"use client";

import { useEffect, useState } from "react";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "done"; count: number | null } | { kind: "error"; message: string };

const remembered = (slug: string) => `asked-to-track:${slug}`;

/**
 * "Count me in": one press asks for a council's promises to be tracked (lib/councilRequests.ts). No email and nothing
 * about the reader is sent; this browser remembers the press (localStorage, never sent anywhere) so it is not asked twice.
 */
export function AskToTrack({ slug, name }: { slug: string; name: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  useEffect(() => {
    try {
      if (localStorage.getItem(remembered(slug))) setState({ kind: "done", count: null });
    } catch {}
    // A page brought back with Back never keeps a spinning button.
    const onShow = (e: PageTransitionEvent) => e.persisted && setState((s) => (s.kind === "sending" ? { kind: "idle" } : s));
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [slug]);

  const ask = async () => {
    if (state.kind === "sending") return;
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/ask-to-track", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ council: slug }) });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; count?: number; message?: string };
      if (!res.ok || !data.ok) return setState({ kind: "error", message: data.message ?? "Something went wrong. Please try again." });
      try {
        localStorage.setItem(remembered(slug), "1");
      } catch {}
      setState({ kind: "done", count: typeof data.count === "number" ? data.count : null });
    } catch {
      setState({ kind: "error", message: "We could not reach the server. Check your connection and try again." });
    }
  };

  if (state.kind === "done")
    return (
      <p className="ask-track-done" role="status">
        Thank you: you have asked for {name}&rsquo;s promises to be tracked.
        {state.count ? ` ${state.count === 1 ? "You are the first to ask." : `${state.count} people have asked so far.`}` : ""}
      </p>
    );

  const sending = state.kind === "sending";
  return (
    <div className="ask-track">
      <p>
        Want {name}&rsquo;s promises tracked too? Tell us with one press: it helps decide which council comes next. No email, and nothing about you is kept.
      </p>
      <button type="button" className="btn" onClick={ask} disabled={sending} aria-busy={sending || undefined}>
        {sending ? <span className="spin" aria-hidden="true" /> : null}
        Count me in for {name}
      </button>
      <p className="finder-msg warn" aria-live="polite">
        {state.kind === "error" ? state.message : null}
      </p>
    </div>
  );
}
