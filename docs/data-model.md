# Data model

The first release stores a versioned JSON document per owner in PostgreSQL. Each row has a revision and last-write ID for atomic conditional updates. Supabase Auth supplies the verified identity. Row policies limit reads and updates to the pre-provisioned owner. App users cannot create owner rows.

Sessions have a stable ID, split, dates, RPE, feedback, symptoms, recovery and optional next-session recommendation. The active session, completed history and imported plans have distinct locations. Each exercise occurrence has its own ID, ordered sets, name and optional equipment context. Substitution preserves completed sets on the original occurrence. Prior prescriptions retain the targets that were revised.

Each set stores prescribed and actual load and reps independently. A legacy observation can represent multiple identical sets. Import preserves source rows, original notes, logged and corrected weights, set classification, RIR, rest and unknown values. Source dates have day precision. The private staging report retains unclassified rows for review.

The local store is namespaced by authenticated owner ID. Each write persists locally before synchronisation. The server accepts an update only at the expected revision. Conflicts retain the local draft. The owner can back it up locally and load the server version.
