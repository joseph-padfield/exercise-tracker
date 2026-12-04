# Decision log

- Focus the first release on push, pull and legs. Cardio planning and migration are deferred.
- Keep the manual recorder independent of assistant availability.
- Use a single owner-scoped document with ordered exercise occurrences and sets for the first release. Atomic replacement keeps session completion and workout edits together during retries.
- Keep import staging files and the detailed personal protocol outside version control. The repository is public.
- Use GPT-6 Luna for the in-app assistant, configurable through OPENAI_MODEL. Validate proposed changes and request owner acceptance before saving.
