import { readFileSync, writeFileSync } from "node:fs";

// Input contains arrays of unformatted Google Sheets rows, including their headers.
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Usage: node scripts/prepare-import.mjs source.json staged.json");
const src = JSON.parse(readFileSync(input, "utf8"));
const blank = () => ({ kg: null, reps: null });
const num = value => typeof value === "number" && Number.isFinite(value) ? value : null;
const date = serial => new Date(Date.UTC(1899,11,30) + serial * 86400000).toISOString().slice(0,10);
const review = [];
const sessions = new Map();
const planned = new Set();
function session(id, day, source, notes = "") {
  return { id, type: "Strength", startedAt: day, completedAt: day, exercises: [], feedback: notes, source, duration: null, distance: null, rpe: null };
}
function append(s, name, set) {
  let exercise = s.exercises.at(-1);
  if (exercise?.name !== name) {
    exercise = { id: set.id + "-exercise", name, sets: [] };
    s.exercises.push(exercise);
  }
  exercise.sets.push(set);
}
for (const [index, r] of src.sessions.slice(1).entries()) {
  if (r[2] !== "Strength") continue;
  if (!["Planned","Completed"].includes(r[3]) || !num(r[1]) || sessions.has(r[0])) throw new Error("Unexpected Sessions row " + (index+2));
  const s = session(r[0], date(r[1]), "Sessions!" + (index+2), r[7] || "");
  const split = /^(PUSH|PULL|LEGS)\s*\|/.exec(s.feedback)?.[1];
  if (split) s.type = split[0] + split.slice(1).toLowerCase();
  if (r[3] === "Planned") { planned.add(s.id); s.completedAt = null; }
  Object.assign(s, { rpe: num(r[4]), symptoms: r[5] || "", recovery: r[6] || "", sourceData: r });
  const rec = s.feedback.match(/(?:^|\n)(NEXT [\s\S]+)/);
  if (rec) s.recommendation = rec[1];
  sessions.set(s.id, s);
}
for (const [index,r] of src.strength.slice(1).entries()) {
  const s = sessions.get(r[0]);
  if (!s || ((r[2] === "Planned") !== planned.has(s.id)) || !r[3]) throw new Error("Unmatched Strength row " + (index+2));
  const measure = { kg: num(r[4]), reps: num(r[5]) };
  const isPlan = planned.has(s.id);
  append(s, r[3], { id: "strength-" + (index+2), plan: isPlan ? measure : blank(), actual: isPlan ? null : measure, count: num(r[6]), setType: r[7], correctedKg: num(r[8]), basis: r[9], rir: String(r[10] ?? ""), rest: String(r[11] ?? ""), note: r[13] || "", sourceRow: num(r[14]), sourceData: r });
}
// The curated workbook explicitly records the first original Gym row in scope.
const first = Math.min(...src.sessions.slice(1).map(r => num(r[8])).filter(n => n !== null && n > 0));
if (!Number.isInteger(first) || src.legacy[first-1]?.[0] !== src.sessions[1][1]) throw new Error("Legacy overlap boundary requires review");
let current;
let lastName = "";
for (const [i,r] of src.legacy.slice(1, first-1).entries()) {
  const row = i+2;
  if (typeof r[0] === "number") {
    current = session("gym-"+row, date(r[0]), "Gym!"+row, r[4] || "");
    current.sourceData = r;
    sessions.set(current.id,current); lastName = ""; continue;
  }
  if (!current || (num(r[2]) === null && num(r[3]) === null)) { review.push({ row, values:r, reason:"Undated or unclassified row" }); lastName = ""; continue; }
  const name = String(r[0] || lastName).trim();
  if (!name) { review.push({ row, values:r, reason:"Missing exercise" }); continue; }
  lastName = name;
  append(current,name,{ id:"gym-row-"+row, plan:blank(), actual:{kg:num(r[1]),reps:num(r[2])}, count:num(r[3]), basis:"As logged; confirm convention", note:r[4] || "", sourceRow:row, sourceData:r });
  if (num(r[3]) === null) review.push({ row, reason:"Unknown group count" });
}
const all = [...sessions.values()].filter(s => s.exercises.length).sort((a,b) => b.startedAt.localeCompare(a.startedAt));
const result = { history: all.filter(s=>s.completedAt), plans: all.filter(s=>!s.completedAt), review, library:src.library };
writeFileSync(output,JSON.stringify(result),{ mode:0o600 });
console.log(JSON.stringify({ history:result.history.length, plans:result.plans.length, review:review.length, curatedGroups:src.strength.length-1, overlapStartsAt:first }));
