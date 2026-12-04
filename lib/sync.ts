import type { Journal } from "./workout";

export type Draft = { journal: Journal; revision: number; write: string | null; pending?: { id: string; journal: Journal }; conflict?: boolean };
export type Remote = { document: Journal; revision: number; last_write: string | null };

export function reconcile(local: Draft | null, remote: Remote): Draft {
  if (!local?.write) return { journal: remote.document, revision: remote.revision, write: null };
  if (local.pending && remote.last_write === local.pending.id) {
    return { journal: local.journal, revision: remote.revision, write: local.write === local.pending.id ? null : local.write };
  }
  if (local.revision !== remote.revision) return { ...local, conflict: true };
  return local;
}
