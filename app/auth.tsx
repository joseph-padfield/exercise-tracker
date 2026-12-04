"use client";
import { useEffect, useState, type ReactNode } from "react";
import { db } from "../lib/supabase";

export function Access({ children }: { children: (owner: string) => ReactNode }) {
  const [owner, setOwner] = useState<string | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, session) => setOwner(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  if (owner) return <>{children(owner)}</>;
  return <main><header><h1>Exercise Tracker</h1></header><section><h2>Private sign-in</h2>
    {!db ? <p>Supabase configuration is required.</p> : owner === undefined ? <p>Checking sign-in…</p> :
      <form onSubmit={async e => {
        e.preventDefault(); const f = new FormData(e.currentTarget); setMessage("Signing in…");
        if ((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "link") {
          const { error } = await db!.auth.signInWithOtp({ email: String(f.get("email")).trim(), options: { shouldCreateUser: false, emailRedirectTo: window.location.origin } });
          setMessage(error ? "Unable to send a sign-in link. Check the address or try again later." : "Check your email for the private sign-in link."); return;
        }
        const { error } = await db!.auth.signInWithPassword({ email: String(f.get("email")).trim(), password: String(f.get("password")) });
        setMessage(error ? "Sign-in failed. Check your account details and connection." : "");
      }}>
        <label>Email<input type="email" name="email" autoComplete="username" required /></label>
        <label>Password<input type="password" name="password" autoComplete="current-password" /></label>
        <button className="primary">Sign in</button> <button value="link">Email me a sign-in link</button><p role="status">{message}</p>
      </form>}
    </section></main>;
}
