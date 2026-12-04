export const strengthSessionTypes = ["Push", "Pull", "Legs"] as const;
export type StrengthSessionType = typeof strengthSessionTypes[number];

// Older local journals may still contain cardio sessions.
type SessionType = StrengthSessionType | "Strength" | "Running" | "Indoor cycling";

export type Performance = { kg: number | null; reps: number | null };
export type Set = { id: string; plan: Performance; actual: Performance | null; originalPlan?: Performance; count?: number | null; note?: string; rir?: string; rest?: string; basis?: string; setType?: string; sourceRow?: number; correctedKg?: number | null };
export type Exercise = { id: string; name: string; originalName?: string; equipment?: string; sets: Set[] };
export type Session = {
  id: string;
  type: SessionType;
  startedAt: string;
  completedAt: string | null;
  exercises: Exercise[];
  duration: number | null;
  distance: number | null;
  rpe: number | null;
  feedback: string;
  symptoms?: string;
  recovery?: string;
  recommendation?: string;
  source?: string;
  priorPrescriptions?: Exercise[];
  sourceData?: unknown;
};
export type Journal = { active: Session | null; history: Session[]; plans?: Session[]; constraints?: string; loadLimits?: { exercise: string; kg: number }[]; equipment?: string };

export function startSession(type: StrengthSessionType): Session {
  return {
    id: crypto.randomUUID(),
    type,
    startedAt: new Date().toISOString(),
    completedAt: null,
    exercises: [],
    duration: null,
    distance: null,
    rpe: null,
    feedback: "",
  };
}

export function finishSession(journal: Journal): Journal {
  if (!journal.active) return journal;
  return {
    ...journal,
    active: null,
    history: [{ ...journal.active, completedAt: new Date().toISOString() }, ...journal.history],
  };
}

export function confirmSet(set: Set): Set {
  if (set.actual || set.plan.reps === null) return set;
  return { ...set, actual: { ...set.plan } };
}

export function newSet(): Set {
  return { id: crypto.randomUUID(), plan: { kg: null, reps: null }, actual: null };
}

export const templates: Record<StrengthSessionType, string[]> = {
  Push: ["Dumbbell chest press", "Dumbbell bicep curl", "Incline dumbbell press", "Hammer curl", "Dumbbell shoulder press", "Preacher curl"],
  Pull: ["Seated row", "Tricep pushdown", "Lat pulldown", "Overhead tricep extension"],
  Legs: ["Leg press", "Hip thrust machine", "Leg extension", "Leg curl"],
};

export function planSession(type: StrengthSessionType): Session {
  const session = startSession(type);
  session.exercises = templates[type].map(name => ({ id: crypto.randomUUID(), name, sets: [newSet()] }));
  return session;
}
