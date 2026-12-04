"use client";
import { useState } from "react";
import { db } from "../lib/supabase";
import type { Proposal } from "../lib/proposals";

export function Assistant({ revision, apply }: { revision: number | null; apply: (proposal: Proposal, revision: number) => boolean }) {
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [pending, setPending] = useState<{ change: Proposal; revision: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <section><h2>Training assistant</h2>
    {messages.map((m, i) => <p key={i}><strong>{m.role === "user" ? "You" : "Assistant"}</strong><br />{m.content}</p>)}
    {pending && <article><h3>Proposed change</h3>
      {pending.change.action === "recommend" ? <p>{pending.change.text}</p> :
        (pending.change.action === "start" ? pending.change.exercises : [pending.change.exercise]).map((ex, i) => <p key={i}><b>{ex.name}</b><br />{ex.sets.map(s => `${s.kg ?? "Unspecified"} kg × ${s.reps}`).join(" · ")}</p>)}
      <button onClick={() => { if (apply(pending.change, pending.revision)) setPending(null); else setError("Workout has changed. Ask for a fresh proposal."); }}>Apply to workout</button>
      <button onClick={() => setPending(null)}>Dismiss</button></article>}
    <form onSubmit={async e => {
      e.preventDefault(); if (busy || revision === null) return;
      const form = e.currentTarget;
      const prompt = String(new FormData(form).get("prompt")).trim();
      if (!prompt) return;
      const next = [...messages, { role: "user" as const, content: prompt }];
      setBusy(true); setError(""); setPending(null);
      try {
        const session = await db?.auth.getSession();
        const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session?.data.session?.access_token }, body: JSON.stringify({ messages: next.slice(-8), revision }) });
        const result = await response.json(); if (!response.ok) throw new Error(result.error);
        setMessages([...next, { role: "assistant", content: result.text }]); form.reset();
        if (result.change) setPending({ change: result.change, revision: result.revision });
      } catch (err) { setError(err instanceof Error ? err.message : "Assistant unavailable."); } finally { setBusy(false); }
    }}>
      <label>Ask about your training<textarea name="prompt" maxLength={3000} placeholder="Plan my next pull session" required /></label>
      <button disabled={busy || revision === null}>{busy ? "Thinking…" : "Ask assistant"}</button>
      {revision === null && <p>Sync your workout to use the assistant.</p>}
    </form><p role="status">{error}</p></section>;
}
