import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BANDS, DATA, RULES_NI, RULES_SCOTLAND, RULES_WALES, bandsOf, type Lever, type Rules } from "@borough-ledger/schema";
import { REFERENCE_INPUT } from "./fixtures";
import {
  bandRatio,
  billFor,
  othersRatio,
  buildWaterfall,
  checkBudget,
  computeBalance,
  councilTaxYieldM,
  decodeScenario,
  defaultScenario,
  encodeScenario,
  mediumTerm,
  displayYear,
  nextFinancialYear,
  perBandDHome,
  ratesBill,
  referendumThresholdPct,
  splitPence,
  type BalanceInput,
  type Scenario,
} from "./index";

const { council: C, rules: R } = DATA;
const TOL = R.balanced_budget.tolerance_m;
const bandD = { council: C.bill.band_d_council, gla: C.bill.band_d_gla };

/** Live data, for checks on the data itself. */
const live: BalanceInput = {
  gapM: C.next_year.gap_m,
  levers: C.next_year.levers,
  toggles: C.next_year.toggles,
  reserves: { general_m: C.next_year.reserves.general.m, minimum_safe_m: C.next_year.reserves.minimum_safe.m },
  referendumThresholdPct: referendumThresholdPct(R.referendum_limit_pct[C.next_year.year]!, C.bill.band_d_council),
  toleranceM: TOL,
};
/** Frozen fixture, for the engine's arithmetic. */
const input = REFERENCE_INPUT;
const scenario = (levers: Scenario["levers"], toggles: Scenario["toggles"] = {}): Scenario => {
  const d = defaultScenario(input);
  return { levers: { ...d.levers, ...levers }, toggles: { ...d.toggles, ...toggles } };
};

describe("council rules (config, sourced)", () => {
  it("band ratios are the statutory 6:7:8:9:11:13:15:18 over 9", () => {
    const ninths = [6, 7, 8, 9, 11, 13, 15, 18];
    bandsOf(R).forEach((b, i) => expect(R.band_ratios.value[b]).toEqual([ninths[i], 9]));
    expect(bandRatio(R, "D")).toBe(1);
    expect(bandRatio(R, "H")).toBe(2);
  });

  it("England and Scotland have bands A to H; only a nation whose rules define Band I (Wales) has it", () => {
    expect(bandsOf(R)).toEqual(BANDS.slice(0, 8));
    expect(bandsOf(RULES_SCOTLAND)).toEqual(BANDS.slice(0, 8));
    expect(() => bandRatio(R, "I")).toThrow(/no Band I/);
  });

  it("single person discount is 25%", () => {
    expect(R.single_person_discount.value).toBe(0.25);
    for (const b of bandsOf(R)) {
      const full = billFor(R, bandD, b, false);
      const alone = billFor(R, bandD, b, true);
      expect(alone.total).toBeCloseTo(full.total * 0.75, 10);
      expect(alone.council).toBeCloseTo(full.council * 0.75, 10);
    }
  });

  it("every rule cites a source", () => {
    for (const id of [R.band_ratios.source_id, R.single_person_discount.source_id, R.balanced_budget.source_id, R.balanced_budget.s114_source_id])
      expect(DATA.sources.get(id)?.url).toMatch(/^https:\/\/www\.legislation\.gov\.uk\//);
  });
});

describe("Scotland's rules (config, sourced)", () => {
  const S = RULES_SCOTLAND;
  // Glasgow's statement, built by etl/scotland.py from the Scottish Government's band table and Scottish Water's leaflet.
  const G = JSON.parse(readFileSync(new URL("../../../data/build/boroughs/glasgow/statement.json", import.meta.url), "utf8"));

  it("council tax bands are 240:280:320:360:473:585:705:882 over 360; Scottish Water's stay at ninths", () => {
    const over360 = [240, 280, 320, 360, 473, 585, 705, 882];
    bandsOf(S).forEach((b, i) => expect(S.band_ratios.value[b]).toEqual([over360[i], 360]));
    expect(bandRatio(S, "H")).toBeCloseTo(2.45, 10);
    expect(othersRatio(S, "H")).toBe(2);
    expect(othersRatio(R, "H")).toBe(bandRatio(R, "H")); // England: one set of ratios for the whole bill
  });

  it("Glasgow's every band matches the council's and Scottish Water's published amounts to the penny, and the discount takes 25% off both", () => {
    const d = { council: G.bill.band_d_council, gla: G.bill.band_d_gla };
    for (const b of bandsOf(S)) {
      const full = billFor(S, d, b, false);
      expect(Math.round(full.council * 100) / 100 + Math.round(full.gla * 100) / 100).toBeCloseTo(G.bill.published_bands[b], 10);
      expect(billFor(S, d, b, true).total).toBeCloseTo(full.total * 0.75, 10);
    }
  });

  it("there are no referendums, and ten instalments", () => {
    for (const y of Object.values(S.referendum_limit_pct)) expect(y.threshold_pct).toBeNull();
    expect(S.instalments.options).toEqual([10]);
  });
});

describe("Wales's rules (config, sourced)", () => {
  const W = RULES_WALES;
  const C2 = JSON.parse(readFileSync(new URL("../../../data/build/boroughs/cardiff/statement.json", import.meta.url), "utf8"));

  it("nine bands, A to I, at 6 to 21 ninths of Band D", () => {
    expect(bandsOf(W)).toEqual([...BANDS]);
    expect(bandRatio(W, "I")).toBeCloseTo(21 / 9, 10);
  });

  it("Cardiff's every band, A to I, is Band D times its ratio to the penny, council and police together", () => {
    const d = { council: C2.bill.band_d_council, gla: C2.bill.band_d_gla };
    for (const b of bandsOf(W)) expect(Math.round(billFor(W, d, b, false).total * 100) / 100).toBeCloseTo(C2.bill.published_bands[b], 10);
  });

  it("no referendums; ten instalments or twelve", () => {
    for (const y of Object.values(W.referendum_limit_pct)) expect(y.threshold_pct).toBeNull();
    expect(W.instalments.options).toEqual([10, 12]);
  });
});

describe("your bill", () => {
  it("Band D reproduces the published split: council £1,009.00 + Mayor of London £510.51 = £1,519.51", () => {
    const d = billFor(R, bandD, "D", false);
    expect(d.council).toBe(1009);
    expect(d.gla).toBe(510.51);
    expect(d.total).toBeCloseTo(C.bill.band_d_total, 10);
  });

  it("every band matches the government's published 2026/27 amount to the penny", () => {
    for (const b of bandsOf(R)) expect(Math.round(billFor(R, bandD, b, false).total * 100) / 100).toBe(C.bill.published_bands[b]);
  });

  it("the Mayor of London's share splits by body: the GLA's own Band D figures, and every band adds back to the penny", () => {
    const split = C.bill.gla_split!;
    const weights = split.map((g) => g.band_d);
    expect(splitPence(C.bill.band_d_gla, weights)).toEqual(weights);
    for (const b of bandsOf(R))
      for (const alone of [false, true]) {
        const gla = Math.round(billFor(R, bandD, b, alone).gla * 100) / 100;
        const parts = splitPence(gla, weights);
        expect(Math.round(parts.reduce((a, p) => a + p, 0) * 100) / 100).toBe(gla);
        parts.forEach((p, i) => expect(Math.abs(p - gla * (weights[i]! / C.bill.band_d_gla))).toBeLessThanOrEqual(0.01));
      }
  });

  it("splitPence gives leftover pence to the largest remainders and refuses nonsense weights", () => {
    expect(splitPence(1, [1, 1, 1])).toEqual([0.34, 0.33, 0.33]);
    expect(splitPence(0.1, [3, 1])).toEqual([0.08, 0.02]);
    expect(() => splitPence(1, [0, 0])).toThrow();
    expect(() => splitPence(1, [2, -1])).toThrow();
  });

  it("council tax yield agrees with tax base × Band D × collection rate", () => {
    const y = councilTaxYieldM(C.tax_base.band_d_equivalents, C.bill.band_d_council, C.tax_base.collection_rate);
    const ct = C.funding.find((f) => f.id === "council_tax")!.m;
    expect(Math.abs(y - ct)).toBeLessThan(TOL);
  });
});

describe("the budget balances", () => {
  it("2026/27 funding, including reserves drawn, equals net spending", () => {
    const b = checkBudget(C.funding, C.services, TOL);
    expect(b.balances).toBe(true);
  });

  it("money the council funds itself equals spending after ring-fenced grants", () => {
    const general = C.funding.filter((f) => !f.ring_fenced_to).reduce((a, f) => a + f.m, 0);
    const spend = C.services.reduce((a, s) => a + s.general_fund_m, 0);
    expect(Math.abs(general - spend)).toBeLessThan(TOL);
  });

  it("an unbalanced year is detected, not hidden", () => {
    const b = checkBudget(C.funding, C.services.slice(1), TOL);
    expect(b.balances).toBe(false);
  });
});

describe("this year's gap", () => {
  it("2026/27 waterfall closes to zero", () => {
    const w = buildWaterfall(C.gap_2026_27, TOL);
    expect(w.closes).toBe(true);
    expect(w.residualM).toBeCloseTo(0, 9);
    expect(w.gapM).toBeCloseTo(17.2, 9); // budget report Table 2: lines opening the gap
  });

  it("a waterfall that does not close is reported", () => {
    const lines = C.gap_2026_27.filter((l) => l.kind !== "close_saving");
    expect(buildWaterfall(lines, TOL).closes).toBe(false);
  });
});

describe("balance it: five reference scenarios", () => {
  const cases: { name: string; s: Scenario; remainingM: number; status: string }[] = [
    { name: "1. defaults: 4.99% rise only", s: scenario({}), remainingM: 10.97307, status: "short" },
    { name: "2. rise, £6m savings, 5% fees, £3m reserves", s: scenario({ savings: 6, fees: 5, reserves: 3 }), remainingM: -0.02693, status: "spare" },
    { name: "3. council tax freeze, £15m savings", s: scenario({ ct_rise: 0, savings: 15 }), remainingM: 0, status: "balanced" },
    { name: "4. 6% rise and £15m reserves", s: scenario({ ct_rise: 6, reserves: 15 }), remainingM: -4.842, status: "spare" },
    {
      name: "5. 5% cut in settlement, services off, officers on",
      s: scenario({ settlement: -5 }, { free_home_care: false, weekly_bins: false, library_hours: false, extra_officers: true }),
      remainingM: 11.18807,
      status: "short",
    },
  ];
  it.each(cases)("$name", ({ s, remainingM, status }) => {
    const r = computeBalance(input, s);
    expect(r.remainingM).toBeCloseTo(remainingM, 9);
    expect(r.status).toBe(status);
  });

  it("every scenario keeps the identity: gap = closed + still to find", () => {
    for (const { s } of cases) {
      const r = computeBalance(input, s);
      expect(r.closedM + r.remainingM).toBeCloseTo(input.gapM, 9);
      expect(r.parts.reduce((a, p) => a + p.m, 0)).toBeCloseTo(r.closedM, 9);
    }
  });

  it("never rounds a small shortfall to balanced", () => {
    const r = computeBalance(input, scenario({ ct_rise: 0, savings: 14.99 }));
    expect(r.status).toBe("short");
    expect(r.flags.section114).toBe(true);
  });
});

describe("balance it: flags", () => {
  it("a council tax rise above 4.99% raises the referendum flag (the law: 5% or more)", () => {
    expect(R.referendum_limit_pct[C.meta.year]).toMatchObject({ threshold_pct: 5, core: 3, adult_social_care: 2, quality: "sourced" });
    expect(computeBalance(input, scenario({ ct_rise: 4.99 })).flags.referendum).toBe(false);
    expect(computeBalance(input, scenario({ ct_rise: 4.999 })).flags.referendum).toBe(false);
    expect(computeBalance(input, scenario({ ct_rise: 4.75 })).flags.referendum).toBe(false);
    expect(computeBalance(input, scenario({ ct_rise: 5 })).flags.referendum).toBe(true);
    expect(computeBalance(input, scenario({ ct_rise: 8 })).flags.referendum).toBe(true);
  });

  it("reserves are one-off and leave less in the bank", () => {
    const r = computeBalance(input, scenario({ reserves: 3 }));
    expect(r.flags.oneOffM).toBe(3);
    expect(r.reservesLeftM).toBe(input.reserves.general_m - 3);
    expect(computeBalance(input, scenario({})).flags.oneOffM).toBe(0);
  });

  it("flags reserves below the safe minimum", () => {
    const small = { ...input, reserves: { general_m: 20, minimum_safe_m: 15 } };
    expect(computeBalance(small, scenario({ reserves: 5 })).flags.belowSafeMinimum).toBe(false);
    expect(computeBalance(small, scenario({ reserves: 10 })).flags.belowSafeMinimum).toBe(true);
  });

  it("raises no referendum flag when government sets no limit", () => {
    expect(computeBalance({ ...input, referendumThresholdPct: null }, scenario({ ct_rise: 8 })).flags.referendum).toBe(false);
    expect(referendumThresholdPct({ threshold_pct: null }, 1009)).toBeNull();
  });

  it("turns H&F's draft 2027/28 limit, 5% plus £150 at Band D, into one percentage", () => {
    expect(R.referendum_limit_pct[C.next_year.year]).toMatchObject({ threshold_pct: 5, plus_gbp: 150, core: 3, adult_social_care: 2, quality: "approx" });
    expect(C.bill.band_d_council).toBe(1009);
    // £1,009.00 × 5% = £50.45, plus £150.00 = £200.45: about 19.87% of £1,009.00.
    expect(live.referendumThresholdPct).toBeCloseTo((200.45 / 1009) * 100, 9);
    expect(referendumThresholdPct({ threshold_pct: 5 }, 1009)).toBe(5);
    expect(computeBalance(live, { levers: { ct_rise: 9.99 }, toggles: {} }).flags.referendum).toBe(false);
    expect(computeBalance({ ...input, referendumThresholdPct: live.referendumThresholdPct }, scenario({ ct_rise: 19.8 })).flags.referendum).toBe(false);
    expect(computeBalance({ ...input, referendumThresholdPct: live.referendumThresholdPct }, scenario({ ct_rise: 19.9 })).flags.referendum).toBe(true);
  });

  it("a lever with an assumed value closes only the difference from it", () => {
    const levers = input.levers.map((l) => (l.id === "ct_rise" ? { ...l, assumed: 4.99 } : l));
    const at = (v: number) => computeBalance({ ...input, levers }, scenario({ ct_rise: v })).parts.find((p) => p.id === "council_tax")!.m;
    expect(at(4.99)).toBeCloseTo(0, 12);
    expect(at(5.99)).toBeCloseTo(0.807, 9);
    expect(at(3.99)).toBeCloseTo(-0.807, 9);
  });

  it("opens on the council's own forecast gap for next year", () => {
    expect(C.next_year.gap_m).toBe(31.4);
    expect(C.next_year.quality).toBe("sourced");
    expect(computeBalance(live, defaultScenario(live)).remainingM).toBeCloseTo(31.4, 9);
  });

  it("does not read the referendum threshold from the lever", () => {
    const levers: Lever[] = input.levers.map((l) => ({ ...l, limit: 99 }));
    expect(computeBalance({ ...input, levers }, scenario({ ct_rise: 5 })).flags.referendum).toBe(true);
  });
});

describe("helpers", () => {
  it("costs a pledge per Band D home", () => {
    expect(perBandDHome(2.5, 82000)).toBeCloseTo(30.4878, 3);
    expect(perBandDHome(2.5, C.tax_base.band_d_equivalents)).toBeCloseTo(26.71, 2);
  });
  it("steps financial years", () => {
    expect(nextFinancialYear("2027-28")).toBe("2028-29");
    expect(nextFinancialYear("2099-00")).toBe("2100-01");
    expect(displayYear("2027-28")).toBe("2027/28");
    expect(() => displayYear("2027-29")).toThrow();
  });
  it("type-checks the rules shape", () => {
    const r: Rules = R;
    expect(Object.keys(r.referendum_limit_pct)).toContain(C.meta.year);
  });
});

describe("medium-term view (docs/MODEL.md §5): five reference scenarios", () => {
  const forecast = [
    { year: "2027-28", gapM: 15 },
    { year: "2028-29", gapM: 30 },
  ];
  const ct = 4.99 * 0.807; // the fixture's default council tax rise closes this much every year
  const run = (s: Scenario) => mediumTerm(input, forecast, s);

  it("1. defaults: the council tax rise keeps closing the gap each year", () => {
    const [y1, y2] = run(scenario({}));
    expect(y1!.remainingM).toBeCloseTo(15 - ct, 9);
    expect(y2!.remainingM).toBeCloseTo(30 - ct, 9);
    expect(y2!.comesBackM).toBe(0);
  });

  it("2. reserves used in 2027/28 reappear in 2028/29", () => {
    const base = run(scenario({}));
    const [y1, y2] = run(scenario({ reserves: 10 }));
    expect(y1!.remainingM).toBeCloseTo(15 - ct - 10, 9);
    expect(y2!.remainingM).toBeCloseTo(base[1]!.remainingM, 9); // the £10m helps once, then the gap is back
    expect(y2!.comesBackM).toBe(10);
    expect(y2!.remainingM - y1!.remainingM).toBeCloseTo(30 - 15 + 10, 9); // MODEL §5: next gap includes reserves used
    expect(y2!.reservesLeftM).toBe(35); // and the reserves stay spent
  });

  it("3. permanent savings close the gap in every year", () => {
    const [y1, y2] = run(scenario({ savings: 5 }));
    expect(y1!.remainingM).toBeCloseTo(15 - ct - 5, 9);
    expect(y2!.remainingM).toBeCloseTo(30 - ct - 5, 9);
  });

  it("4. stopping services is a recurring choice", () => {
    const [, y2] = run(scenario({}, { free_home_care: false, weekly_bins: false }));
    expect(y2!.remainingM).toBeCloseTo(30 - ct - 4, 9);
  });

  it("5. a mix of recurring and one-off choices", () => {
    const [y1, y2] = run(scenario({ ct_rise: 6, reserves: 5, fees: 5, settlement: -2 }));
    const recurring = 6 * 0.807 + 5 * 0.4 - 2 * 0.763;
    expect(y1!.recurringM).toBeCloseTo(recurring, 9);
    expect(y1!.remainingM).toBeCloseTo(15 - recurring - 5, 9);
    expect(y2!.remainingM).toBeCloseTo(30 - recurring, 9);
    expect(y2!.status).toBe("short");
  });

  it("opens on the council's own forecast for both years", () => {
    const years = mediumTerm(live, C.next_year.forecast.map((f) => ({ year: f.year, gapM: f.gap_m })), defaultScenario(live));
    expect(years.map((y) => y.year)).toEqual(["2027-28", "2028-29"]);
    expect(years[0]!.remainingM).toBeCloseTo(31.4, 9);
    expect(years[1]!.remainingM).toBeCloseTo(57.3, 9);
  });
});

describe("scenario links", () => {
  it("encodes only choices that differ from the start, and decodes them back", () => {
    expect(encodeScenario(input, scenario({}))).toBe("");
    const s = scenario({ ct_rise: 5.5, reserves: 3 }, { weekly_bins: false, extra_officers: true });
    const code = encodeScenario(input, s);
    expect(code).toBe("ct:5.5,rs:3,off:weekly_bins,on:extra_officers");
    expect(decodeScenario(input, code)).toEqual(s);
  });

  it("ignores unknown keys and clamps or snaps bad values", () => {
    const d = decodeScenario(input, "ct:99,sv:3.3,zz:1,rs:abc,off:nope.weekly_bins,garbage");
    expect(d.levers.ct_rise).toBe(8); // fixture max
    expect(d.levers.savings).toBe(3.5); // snapped to the 0.5 step
    expect(d.levers.reserves).toBe(0);
    expect(d.toggles.weekly_bins).toBe(false);
    expect(decodeScenario(input, null)).toEqual(defaultScenario(input));
  });

  it("round-trips the live levers, including the forecast's 4.99%", () => {
    const s = { ...defaultScenario(live), levers: { ...defaultScenario(live).levers, ct_rise: 4.99, fees: 3 } };
    expect(decodeScenario(live, encodeScenario(live, s))).toEqual(s);
  });
});

describe("Northern Ireland's domestic rates", () => {
  const cap = RULES_NI.capital_value_cap.value;
  const allowance = RULES_NI.lone_pensioner_allowance.value;
  // Belfast 2026-27: district 0.4492p and regional 0.5559p in the pound (Department of Finance).
  const p = { district: 0.004492, regional: 0.005559 };

  it("is the capital value times the two rates, with no bands", () => {
    const b = ratesBill(123_000, p, { cap, allowance }, false);
    expect(b.rateable).toBe(123_000);
    expect(b.district).toBeCloseTo(552.516, 6);
    expect(b.regional).toBeCloseTo(683.757, 6);
    expect(b.total).toBeCloseTo(1236.273, 6);
  });

  it("ignores value above the £400,000 cap", () => {
    expect(cap).toBe(400_000);
    expect(ratesBill(650_000, p, { cap, allowance }, false)).toEqual(ratesBill(400_000, p, { cap, allowance }, false));
    expect(ratesBill(650_000, p, { cap, allowance }, false).rateable).toBe(400_000);
  });

  it("takes 20% off both parts for a lone pensioner", () => {
    expect(allowance).toBe(0.2);
    const full = ratesBill(150_000, p, { cap, allowance }, false);
    const lpa = ratesBill(150_000, p, { cap, allowance }, true);
    expect(lpa.total).toBeCloseTo(full.total * 0.8, 9);
    expect(lpa.district / lpa.regional).toBeCloseTo(full.district / full.regional, 12);
  });

  it("refuses a value that is not a number of pounds", () => {
    expect(() => ratesBill(-1, p, { cap, allowance }, false)).toThrow();
    expect(() => ratesBill(Number.NaN, p, { cap, allowance }, false)).toThrow();
  });
});
