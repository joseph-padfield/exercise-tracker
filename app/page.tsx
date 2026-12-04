"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { confirmSet, finishSession, newSet, planSession, strengthSessionTypes } from "../lib/workout";
import type { Exercise, Journal, Performance, Session, Set } from "../lib/workout";

import { Access } from "./auth";
import { Assistant } from "./assistant";
import { Progress } from "./progress";
import { journalStore } from "../lib/journal-store";
import { db } from "../lib/supabase";
import { applyProposal } from "../lib/proposals";
type Save = ReturnType<typeof journalStore>["save"];

function Metric({ label, value, onChange, step = 1, max }: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number | "any";
  max?: number;
}) {
  return <label>{label}<input type="number" min="0" max={max} step={step} value={value ?? ""}
    onChange={(event) => {
      const input = event.currentTarget;
      if (input.value === "" && !input.validity.badInput) onChange(null);
      else if (input.validity.valid && Number.isFinite(input.valueAsNumber)) onChange(input.valueAsNumber);
    }} /></label>;
}

function SetRow({ set, number, update, remove }: {
  set: Set;
  number: number;
  update: (set: Set) => void;
  remove: () => void;
}) {
  function editPlan(field: keyof Performance, value: number | null) {
    update({ ...set, originalPlan: set.originalPlan ?? set.plan, plan: { ...set.plan, [field]: value } });
  }

  return <fieldset>
    <legend>Set {number}{set.actual ? " · Recorded" : ""}</legend>
    <div className="row">
      <Metric label="Planned kg" step="any" value={set.plan.kg} onChange={(value) => editPlan("kg", value)} />
      <Metric label="Planned reps" value={set.plan.reps} onChange={(value) => editPlan("reps", value)} />
    </div>
    <div className="row">
      {set.actual
        ? <span>{set.actual.kg ?? "—"} kg × {set.actual.reps ?? "—"} reps</span>
        : <button disabled={set.plan.reps === null} onClick={() => update(confirmSet(set))}>Log as planned</button>}
      <details>
        <summary>{set.actual ? "Edit actual" : "Log different result"}</summary>
        <form key={JSON.stringify(set.actual)} className="row" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const kg = String(data.get("kg"));
          update({ ...set, actual: { kg: kg === "" ? null : Number(kg), reps: Number(data.get("reps")) } });
          event.currentTarget.closest("details")?.removeAttribute("open");
        }}>
          <label>Actual kg<input name="kg" type="number" min="0" step="any" defaultValue={set.actual?.kg ?? ""} /></label>
          <label>Actual reps<input name="reps" type="number" min="0" required defaultValue={set.actual?.reps ?? ""} /></label>
          <button>Save actual</button>
        </form>
      </details>
      <button aria-label={`Remove set ${number}`} onClick={() => {
        if (!set.actual || window.confirm("Remove this recorded set?")) remove();
      }}>Remove</button>
    </div>
    <details><summary>Effort and technique</summary>
      <label>Reps in reserve<select value={set.rir ?? ""} onChange={e => update({ ...set, rir: e.target.value })}>{["","0","1","2","3","4+"].map(v => <option key={v} value={v}>{v || "Unknown"}</option>)}</select></label>
      <label>Set notes<input value={set.note ?? ""} placeholder="Technique, failed reps or discomfort" onChange={e => update({ ...set, note: e.target.value })} /></label>
    </details>
  </fieldset>;
}

function Recorder({ session, save }: { session: Session; save: Save }) {
  const cardio = session.type === "Running" || session.type === "Indoor cycling";
  function change(update: (session: Session) => Session) {
    save((journal) => journal.active?.id === session.id ? { ...journal, active: update(journal.active) } : journal);
  }
  function editExercise(id: string, update: (exercise: Exercise) => Exercise) {
    change((active) => ({ ...active, exercises: active.exercises.map((exercise) => exercise.id === id ? update(exercise) : exercise) }));
  }

  return <>
    <h2>{session.type}</h2>
    {session.exercises.map((exercise, index) => <article key={exercise.id}>
      <div className="row">
        <h3>{exercise.name}</h3>
        <button disabled={index === 0} aria-label={`Move ${exercise.name} up`} onClick={() => change((active) => {
          const exercises = [...active.exercises];
          const position = exercises.findIndex(({ id }) => id === exercise.id);
          if (position > 0) exercises.splice(position - 1, 2, exercises[position], exercises[position - 1]);
          return { ...active, exercises };
        })}>Move up</button>
      </div>
      <details><summary>Equipment and substitution</summary>
        <label>Equipment / load basis<input value={exercise.equipment ?? ""} onChange={e => { const equipment = e.target.value; editExercise(exercise.id, item => ({ ...item, equipment })); }} /></label>
        <form onSubmit={e => {
          e.preventDefault(); const name = String(new FormData(e.currentTarget).get("replacement")).trim();
          if (!name) return;
          change(active => ({ ...active, priorPrescriptions: [...(active.priorPrescriptions ?? []), exercise],
            exercises: active.exercises.flatMap(item => {
              if (item.id !== exercise.id) return [item];
              const done = item.sets.filter(set => set.actual);
              const replacement = { id: crypto.randomUUID(), name, originalName: item.name, sets: [newSet()] };
              return done.length ? [{ ...item, sets: done }, replacement] : [replacement];
            }) }));
        }}><label>Substitute exercise<input name="replacement" required maxLength={100} /></label><button>Substitute</button></form>
      </details>
      {exercise.sets.map((set, index) => <SetRow key={set.id} set={set} number={index + 1}
        update={(next) => editExercise(exercise.id, (item) => ({ ...item, sets: item.sets.map((existing) => existing.id === set.id ? next : existing) }))}
        remove={() => editExercise(exercise.id, (item) => ({ ...item, sets: item.sets.filter(({ id }) => id !== set.id) }))} />)}
      <button onClick={() => editExercise(exercise.id, (item) => ({ ...item, sets: [...item.sets, newSet()] }))}>Add set</button>
    </article>)}
    {cardio ? <div className="row">
      <Metric label="Duration (min)" step="any" value={session.duration} onChange={(duration) => change((active) => ({ ...active, duration }))} />
      <Metric label="Distance (km)" step="any" value={session.distance} onChange={(distance) => change((active) => ({ ...active, distance }))} />
    </div> : <form className="row" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const name = String(new FormData(form).get("exercise") ?? "").trim();
      if (!name) return;
      change((active) => ({ ...active, exercises: [...active.exercises, { id: crypto.randomUUID(), name, sets: [newSet()] }] }));
      form.reset();
    }}>
      <label>Exercise name<input name="exercise" required maxLength={100} /></label><button>Add exercise</button>
    </form>}
    <Metric label="Session RPE (0–10)" max={10} value={session.rpe} onChange={(rpe) => change((active) => ({ ...active, rpe }))} />
    <label>Session feedback<textarea value={session.feedback} onChange={(event) => {
      const feedback = event.currentTarget.value;
      change((active) => ({ ...active, feedback }));
    }} /></label>
    {(["symptoms","recovery","recommendation"] as const).map((field,i) => <label key={field}>{["Physical feedback","Recovery","Next session recommendation"][i]}<textarea value={session[field] ?? ""} onChange={e => { const value = e.target.value; change(active => ({ ...active, [field]: value })); }} /></label>)}
    <button className="primary" onClick={() => {
      if (window.confirm("Finish this workout and move it to History?")) {
        save((journal) => journal.active?.id === session.id ? finishSession(journal) : journal);
      }
    }}>Finish workout</button>
  </>;
}

export default function Home() {
  return <Access>{owner => <Tracker key={owner} owner={owner} />}</Access>;
}
function Tracker({ owner }: { owner: string }) {
  const store = useMemo(() => journalStore(owner), [owner]);
  useEffect(() => store.start(), [store]);
  useEffect(() => { if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  const { draft, status } = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const journal = draft?.journal;
  const save = store.save;
  const [tab, setTab] = useState("Workout");
  return <main>
    <header><div><h1>Exercise Tracker</h1><p role="status">{status}</p></div><button onClick={() => db?.auth.signOut({ scope: "local" })}>Sign out</button></header>
    {draft?.conflict && <button onClick={store.useRemote}>Back up local edits and load server copy</button>}
    <nav aria-label="Training">{["Workout","History","Progress","Assistant"].map(name => <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => setTab(name)}>{name}</button>)}</nav>
    {journal && draft ? <>
      <section id="workout" hidden={tab !== "Workout"}>
        {journal.active ? <Recorder key={journal.active.id} session={journal.active} save={save} /> : <>
          <h2>Start a workout</h2>
          <div className="row">{strengthSessionTypes.map((type) => <button key={type} onClick={() => save((current) =>
            current.active ? current : { ...current, active: planSession(type) })}>{type}</button>)}</div>
        </>}
        <details><summary>Training constraints and equipment</summary>
        {(["constraints","equipment"] as const).map(field => <label key={field}>{field === "constraints" ? "Current restrictions and recovery" : "Available equipment"}<textarea value={journal[field] ?? ""} onChange={e => { const value = e.target.value; save(j => ({ ...j, [field]: value })); }} /></label>)}
          {(journal.loadLimits ?? []).map((limit,i) => <div key={i} className="row"><span>{limit.exercise} · maximum {limit.kg} kg</span>
            <button onClick={() => save(j => ({ ...j, loadLimits: j.loadLimits?.filter((_, index) => index !== i) }))}>Remove limit</button></div>)}
          <form className="row" onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const fields = new FormData(form);
            const exercise = String(fields.get("exercise")).trim(); const kg = Number(fields.get("kg"));
            if (exercise && Number.isFinite(kg) && kg >= 0) { save(j => ({ ...j, loadLimits: [...(j.loadLimits ?? []), { exercise, kg }] })); form.reset(); }
          }}><label>Exercise name for load limit<input name="exercise" required /></label><label>Maximum kg<input type="number" name="kg" min="0" step="any" required /></label><button>Add load limit</button></form>
        </details>
      </section>
      <section id="history" hidden={tab !== "History"}>
        <h2>History</h2>
        {journal.history.length === 0 && <p>No completed workouts yet.</p>}
        {journal.history.map((session) => <details key={session.id}>
          <summary>{session.type} · {new Date(session.startedAt).toLocaleDateString("en-GB")}</summary>
          {session.rpe !== null && <p>RPE {session.rpe}</p>}
          {session.duration !== null && <p>{session.duration} minutes</p>}
          {session.distance !== null && <p>{session.distance} km</p>}
          {session.symptoms && <p>Physical feedback · {session.symptoms}</p>}
          {session.recovery && <p>Recovery · {session.recovery}</p>}
          {session.recommendation && <p>Next session · {session.recommendation}</p>}
          {session.feedback && <p>{session.feedback}</p>}
          {session.exercises.map((exercise) => <div key={exercise.id}>
            <h3>{exercise.name}</h3><p>{exercise.equipment}</p>
            <ol>{exercise.sets.map((set) => <li key={set.id}>
              Planned {set.plan.kg ?? "—"} kg × {set.plan.reps ?? "—"} reps · {set.actual ? `Actual ${set.actual.kg ?? "—"} kg × ${set.actual.reps ?? "—"} reps` : "Unrecorded"} {set.count && set.count > 1 ? " · " + set.count + " grouped sets" : ""} {set.basis} {set.rir && " · RIR " + set.rir} {set.note}
            </li>)}</ol>
          </div>)}
        </details>)}
      </section>
      {tab === "Progress" && <Progress history={journal.history} />}
      <div hidden={tab !== "Assistant"}><Assistant revision={draft.write || draft.conflict ? null : draft.revision} apply={(change, revision) => {
        const current = store.snapshot().draft;
        if (!current || current.write || current.revision !== revision || current.conflict) return false;
        save(j => applyProposal(j, change)); return true;
      }} /></div>
    </> : <button onClick={store.sync}>Retry loading workouts</button>}
  </main>;
}
