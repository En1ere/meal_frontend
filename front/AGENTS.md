# Карта приложения `front`

- `src/app` — Next App Router, layouts, metadata и composition root.
- `src/widgets` — оболочки и междоменные композиции.
- `src/features` — пользовательские сценарии и публичные `client.ts`/`server.ts`/`index.ts`.
- `src/entities` — устойчивые модели и query keys.
- `src/shared` — transport, runtime, config, storage и общие UI-примитивы.
- `src/mocks` — development/test adapters; не production API.
- `contracts` — снимки OpenAPI и тестовые контрактные данные.
- `test` — unit, contract и architecture tests.
- `scripts` — генераторы и quality gates.

Запуск — `../README.md`; границы — `../ARCHITECTURE.md`; приёмка — `../FRONTEND_TESTING.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
