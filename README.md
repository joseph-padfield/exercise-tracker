# Exercise Tracker

A private, mobile-first push, pull and legs tracker built with Next.js, Supabase and the OpenAI Responses API.

## Run locally

Use Node 24. Run `npm ci`, copy `.env.example` to `.env.local`, fill in the project URL and publishable key, then run `npm run dev`. The assistant additionally requires the server-only OpenAI key. Run `npm test`, `npm run typecheck` and `npm run build` before deployment.

Apply the SQL in `supabase/migrations` to the intended Supabase project. Provision the single owner row with the lowercase verified owner email using the SQL dashboard, create the owner's confirmed email/password login in Authentication, and disable public signups. The app has a sign-in screen. Vercel uses the same environment variable names. Use a private location for any source data or personal documentation.

## Project records

- [Project brief](docs/project-brief.md)
- [Training methodology](docs/training-methodology.md)
- [Data model](docs/data-model.md)
- [Decision log](docs/decision-log.md)
- [Implementation and validation](docs/implementation-plan.md)
