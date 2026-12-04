import { z } from "zod";
import { newSet, startSession, type Journal, type Session } from "./workout.ts";

const target = z.object({ kg: z.number().min(0).max(2000).nullable(), reps: z.number().int().min(1).max(200) }).strict();
const motion = z.object({ name: z.string().trim().min(1).max(100), equipment: z.string().max(100), sets: z.array(target).min(1).max(20) }).strict();
export const proposalSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), type: z.enum(["Push", "Pull", "Legs"]), exercises: z.array(motion).min(1).max(20) }).strict(),
  z.object({ action: z.literal("revise"), exerciseId: z.string(), exercise: motion }).strict(),
  z.object({ action: z.literal("recommend"), sessionId: z.string(), text: z.string().min(1).max(3000) }).strict(),
]);
export type Proposal = z.infer<typeof proposalSchema>;

export function applyProposal(journal: Journal, proposal: Proposal): Journal {
  const p = proposalSchema.parse(proposal);
  const motions = p.action === "start" ? p.exercises : p.action === "revise" ? [p.exercise] : [];
  for (const motion of motions) {
    const limits = journal.loadLimits?.filter(limit => limit.exercise.trim().toLowerCase() === motion.name.trim().toLowerCase()) ?? [];
    if (limits.some(limit => motion.sets.some(set => set.kg !== null && set.kg > limit.kg))) {
      throw new Error("Proposed load exceeds an active exercise limit.");
    }
  }
  const toExercise = (ex: z.infer<typeof motion>) => ({
    id: crypto.randomUUID(), name: ex.name, equipment: ex.equipment,
    sets: ex.sets.map(plan => ({ ...newSet(), plan })),
  });
  if (p.action === "start") {
    if (journal.active) throw new Error("Finish the active session first.");
    return { ...journal, active: { ...startSession(p.type), exercises: p.exercises.map(toExercise) } };
  }
  if (p.action === "recommend") {
    const session = [journal.active, ...journal.history].find(s => s?.id === p.sessionId);
    if (!session) throw new Error("Session missing.");
    const updated: Session = { ...session, recommendation: p.text };
    return { ...journal, active: journal.active?.id === session.id ? updated : journal.active,
      history: journal.history.map(s => s.id === session.id ? updated : s) };
  }
  const active = journal.active;
  const old = active?.exercises.find(ex => ex.id === p.exerciseId);
  if (!active || !old) throw new Error("Exercise missing from the active workout.");
  const recorded = old.sets.filter(s => s.actual);
  const replacement = toExercise(p.exercise);
  replacement.id = old.id;
  const newOccurrence = { ...replacement, originalName: old.originalName ?? old.name };
  const same = old.name === p.exercise.name && (old.equipment ?? "") === p.exercise.equipment;
  const exercises = active.exercises.flatMap(ex => {
    if (ex.id !== old.id) return [ex];
    if (same) return [{ ...ex, sets: [...recorded, ...replacement.sets] }];
    if (!recorded.length) return [newOccurrence];
    return [{ ...old, sets: recorded }, { ...newOccurrence, id: crypto.randomUUID() }];
  });
  return { ...journal, active: { ...active, exercises, priorPrescriptions: [...(active.priorPrescriptions ?? []), old] } };
}
