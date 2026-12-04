import assert from "node:assert/strict";
import test from "node:test";
import { confirmSet, finishSession, newSet, startSession } from "../lib/workout.ts";

test("actual performance is recorded only on confirmation and stays independent of the plan", () => {
  const empty = newSet();
  assert.equal(confirmSet(empty), empty);
  const plan = { kg: 12.5, reps: 10 };
  const recorded = confirmSet({ ...empty, plan });
  assert.deepEqual(recorded.actual, plan);
  assert.notEqual(recorded.actual, plan);
  assert.equal(confirmSet(recorded), recorded);
});

test("finishing preserves one completed session and does not repeat on retry", () => {
  const session = startSession("Pull");
  const settings = { constraints: "Test restriction", equipment: "Test gym", plans: [startSession("Push")] };
  const journal = finishSession({ ...settings, active: session, history: [] });
  assert.equal(journal.constraints, settings.constraints);
  assert.equal(journal.equipment, settings.equipment);
  assert.deepEqual(journal.plans, settings.plans);
  assert.equal(journal.active, null);
  assert.equal(journal.history[0].id, session.id);
  assert.ok(journal.history[0].completedAt);
  assert.equal(finishSession(journal), journal);
});

test("reconciliation recognises an accepted write after a lost response and preserves later edits", async () => {
  const { reconcile } = await import("../lib/sync.ts");
  const older = { active: startSession("Legs"), history: [] };
  const newer = { ...older, constraints: "Temporary test constraint" };
  const local = { revision: 0, write: "second", journal: newer, pending: { id: "first", journal: older } };
  assert.deepEqual(reconcile(local, { document: older, revision: 1, last_write: "first" }), { revision: 1, write: "second", journal: newer });
  assert.equal(reconcile(local, { document: older, revision: 1, last_write: "other" }).conflict, true);
});

test("a substitution preserves performed sets and starts independent targets", async () => {
  const { applyProposal } = await import("../lib/proposals.ts");
  const active = startSession("Pull");
  const set = { ...newSet(), actual: { kg: 12, reps: 8 } };
  active.exercises = [{ id:"original", name:"Test row", sets:[set,newSet()] }];
  const updated = applyProposal({ active, history:[] }, { action:"revise", exerciseId:"original", exercise:{ name:"Different row",equipment:"test",sets:[{kg:null,reps:8}] } });
  assert.deepEqual(updated.active.exercises[0].sets,[set]);
  assert.equal(updated.active.exercises[1].sets[0].actual,null);
  assert.equal(updated.active.priorPrescriptions[0].sets.length,2);
});
