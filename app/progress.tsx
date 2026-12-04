import { useState } from "react";
import type { Session } from "../lib/workout";
export function Progress({ history }: { history: Session[] }) {
  const [selection, choose] = useState("");
  const rows = history.flatMap(s => s.exercises.flatMap(ex => ex.sets.filter(set => set.actual).map(set => ({
    key: JSON.stringify([ex.name, ex.equipment || "", set.basis || ""]), name: ex.name, equipment: ex.equipment, basis: set.basis, date: s.startedAt, set,
  }))));
  const choices = new Map(rows.map(r => [r.key, [r.name, r.equipment, r.basis].filter(Boolean).join(" · ")]));
  return <section><h2>Progress</h2><p>{history.length} completed sessions · {history.filter(s => Date.now() - Date.parse(s.startedAt) <= 28 * 86400000).length} in the past four weeks</p>
    <label>Exercise and equipment<select value={selection} onChange={e => choose(e.target.value)}><option value="">Select exercise</option>{[...choices].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    {selection && <><p>Check equipment and load basis before comparing results.</p><table><thead><tr><th>Date</th><th>Logged kg</th><th>Reps</th><th>Sets</th></tr></thead><tbody>{rows.filter(r => r.key === selection).map((r,i) => <tr key={i}><td>{new Date(r.date).toLocaleDateString("en-GB")}</td><td>{r.set.actual?.kg ?? "—"}</td><td>{r.set.actual?.reps ?? "—"}</td><td>{r.set.count === null ? "Unknown" : r.set.count ?? 1}</td></tr>)}</tbody></table></>}
    <h3>Session effort and recovery</h3>{history.filter(s => s.rpe !== null || s.symptoms || s.recovery).map(s => <p key={s.id}>{s.startedAt.slice(0,10)} · {s.type} · RPE {s.rpe ?? "—"}<br />{[s.symptoms,s.recovery].filter(Boolean).join(" · ")}</p>)}
  </section>;
}
