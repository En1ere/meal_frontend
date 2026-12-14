# Meal Planner frontend app

Next.js App Router приложение пользовательского Meal Planner. Устанавливается и запускается из корня workspace; backend и admin являются отдельными проектами.

## Структура

- `src/app` — маршруты и layouts;
- `src/widgets` — оболочки;
- `src/features` — пользовательские сценарии;
- `src/entities` — модели и query keys;
- `src/shared` — API/runtime/storage/UI;
- `src/mocks` — mock-режим;
- `contracts`, `test`, `scripts` — контракты и проверки.

Архитектурные границы описаны в `../ARCHITECTURE.md`.

## Команды

Из корня репозитория:

```powershell
npm ci
npm run dev
npm run check
npm run build
```

Из workspace приложения доступны `contracts:check`, `architecture:check`, `typecheck`, `lint`, `test` и их focused-проверки. Полная ручная матрица находится в `../FRONTEND_TESTING.md`.

AI-функциональность временно отключена: все `/ai/**` показывают request-free заглушку, mock API отвечает `503`, а generated wire-контракты сохранены для контролируемого включения.
