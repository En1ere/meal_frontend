# Карта проекта `meal_frontend`

Самостоятельный workspace пользовательского Meal Planner. `meal_backend` и `meal_admin` — отдельные проекты; прямые импорты их исходников запрещены.

## Структура

- `front` — Next.js App Router приложение.
- `design-system` — локальный npm workspace компонентов и токенов.
- `docs/product` — продуктовая спецификация по доменам.
- `docs/legal` — юридические draft-документы и manifest-источники.
- `e2e-front` — browser-сценарии пользовательского приложения.
- `scripts` — workspace quality, integration, production и E2E runners.
- `config` — операционная конфигурация проекта.

## Куда идти дальше

- запуск, режимы и команды — `README.md`;
- архитектура — `ARCHITECTURE.md`;
- структура приложения — `front/AGENTS.md`;
- ручная приёмка — `FRONTEND_TESTING.md`;
- выпуск и rollback — `DEPLOYMENT.md`;
- продуктовая карта — `MEAL_PLANNER_MASTER_v3.md`;
- точный состав автоматических проверок — `package.json`, `front/package.json`, `.github/workflows/`.
