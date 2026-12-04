import { db } from "./supabase";
import { reconcile, type Draft, type Remote } from "./sync";
import type { Journal } from "./workout";

export function journalStore(owner: string) {
  const key = "workout.owner.v2." + owner;
  const listeners = new Set<() => void>();
  let draft: Draft | null = null;
  let status = "Loading workouts…";
  let running = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout>;
  let snapshot = { draft, status } as { draft: Draft | null; status: string };
  function notify(message: string) {
    status = message;
    snapshot = { draft, status };
    listeners.forEach(fn => fn());
  }
  function persist(next: Draft) {
    localStorage.setItem(key, JSON.stringify(next));
    draft = next;
  }
  function queue() {
    clearTimeout(timer);
    timer = setTimeout(() => void sync(), 450);
  }
  function load(): Draft | null {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }
  async function sync() {
    if (disposed || running || !db) return;
    running = true;
    try {
      const { data, error } = await db.from("workout_journals").select("document,revision,last_write").single();
      if (disposed) return;
      if (error || !data) throw new Error("Could not reach your owner record. Check your connection or sign in again.");
      draft = load();
      persist(reconcile(draft, data as Remote));
      if (!draft) draft = load();
      if (!draft) return;
      if (draft.conflict) { notify("Another device changed this workout. Your local edits are preserved."); return; }
      if (draft.write) {
        const pending = draft.pending ?? { id: draft.write, journal: draft.journal };
        const revision = draft.revision;
        persist({ ...draft, pending });
        notify("Saving to Supabase…");
        const result = await db.from("workout_journals").update({ document: pending.journal, revision: revision + 1, last_write: pending.id })
          .eq("revision", revision).select("revision,last_write").maybeSingle();
        if (disposed) return;
        if (result.error) throw new Error("Saved on this device. Waiting to sync.");
        if (result.data) persist(reconcile(load(), { ...result.data, document: pending.journal }));
        queue();
      }
      notify(draft.write ? "Saved on this device • sync pending" : "Synced");
    } catch (error) { if (!disposed) notify(error instanceof Error ? error.message : "Sync unavailable"); }
    finally { running = false; }
  }
  return {
    snapshot: () => snapshot,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    start() {
      disposed = false;
      try { draft = load(); notify(draft ? "Saved on this device" : status); } catch { notify("Local storage could not be read."); return; }
      void sync();
      const interval = setInterval(sync, 15000);
      window.addEventListener("online", sync);
      function changed(e: StorageEvent) { if (e.key === key) { draft = load(); notify("Updated on this device"); queue(); } }
      window.addEventListener("storage", changed);
      return () => { disposed = true; clearInterval(interval); clearTimeout(timer); window.removeEventListener("online", sync); window.removeEventListener("storage", changed); };
    },
    save(update: (journal: Journal) => Journal) {
      try {
        const current = load();
        if (!current || current.conflict) return;
        const journal = update(current.journal);
        if (journal === current.journal) return;
        persist({ ...current, journal, write: crypto.randomUUID() });
        notify("Saved on this device • sync pending");
        queue();
      } catch { notify("Change could not be saved on this device."); }
    },
    async useRemote() {
      if (!db) return;
      const { data, error } = await db.from("workout_journals").select("document,revision,last_write").single();
      if (error || !data) { notify("Could not retrieve the server copy."); return; }
      localStorage.setItem(key + ".conflict-backup", JSON.stringify(load()));
      persist(reconcile(null, data)); notify("Synced • previous draft backed up on this device");
    },
    sync,
  };
}
