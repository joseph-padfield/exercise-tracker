# Exercise Tracker

A private mobile-first PWA for planning, recording and analysing weight training. The first release covers push, pull and legs. The owner can record sets while equipment changes, recover an interrupted session, review exercise history and request evidence-based training adjustments.

## Confirmed scope

Workout, History, Progress and Assistant are the primary destinations. Store planned and actual sets separately. Support exercise ordering, substitutions, one-tap completion, individual load and repetition edits, session RPE, physical feedback and persistent next-session recommendations. Support poor connectivity and manual recording during assistant outages.

Use Supabase for authentication and owner-only PostgreSQL storage, Vercel for hosting and a server-side OpenAI Responses integration. Migrate historical strength data after reconciliation. Preserve unknown values, source references and grouped observations.

## Decisions and open items

The [decision log](decision-log.md) records implementation choices. The [data model](data-model.md) and [implementation plan](implementation-plan.md) cover storage and release validation. Historical equipment equivalence, ambiguous load conventions and unresolved source rows require evidence before inclusion in comparable trends.

The private source reconciliation, project links and individual training constraints are kept outside the public repository.
