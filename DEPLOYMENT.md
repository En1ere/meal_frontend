# Meal frontend — deployment runbook

Runbook пользовательской Next.js SPA. Актуальные версии frontend, backend, schema и image digest перед выпуском берутся из package manifests, CI artifact и защищённого server inventory; исторические значения здесь не фиксируются.

## Граница выпуска

- Репозиторий выпускает только `front` и локальный `design-system` workspace.
- Backend, миграции, PostgreSQL, TLS и общая сеть выпускаются по runbook `meal_backend`.
- Production build использует real API. Mocks, source maps, env-файлы и QA output в artifact запрещены.
- Все AI-маршруты сейчас являются request-free заглушками; mock API для `/api/v1/ai/**` возвращает `503`.

## Quality gate

```powershell
npm ci
$env:QA_OUTPUT_DIR='<отдельный временный каталог внутри разрешённого temp root>'
npm run check
npm run build
npm run test:e2e:front -- --list
```

Mock browser-проверка не доказывает работу real backend, БД или внешних провайдеров. Полная ручная матрица находится в `FRONTEND_TESTING.md`.

## Доставка

1. Quality workflow проверяет актуальный source SHA.
2. Собирается immutable Next standalone image с commit tag и provenance.
3. На сервер передаются только image reference с registry digest и точный source SHA.
4. Allowlisted deploy helper обновляет только frontend, ждёт `/healthz` и при ошибке возвращает предыдущий digest.
5. Контейнер публикуется только на loopback; host Nginx завершает TLS и проксирует same-origin `/api` в backend.

Не использовать mutable tags, не редактировать server inventory/Compose вручную и не менять БД из frontend rollout.

## Post-deploy smoke

- frontend `/healthz`, backend liveness/readiness и публичный root;
- `/auth`, публичный deep link и приватный route с безопасным returnTo;
- login → authenticated page → reload → logout;
- сохранение темы и отсутствие horizontal overflow;
- отсутствие mock-запросов, source maps, секретов, PII и uncaught browser errors;
- все `/ai/**` показывают временную заглушку и не отправляют AI-запросы.

## Rollback

Вернуть предыдущий проверенный frontend image digest через allowlisted helper, предварительно подтвердив его совместимость с текущим backend/OpenAPI. После rollback повторить health, public/private routing, login/logout и AI-stub smoke. Если проблема относится к backend/schema, применять backend recovery plan.

## Внешние gates

Payment, production email/push, AI, storage/scanner, legal approval, custom DNS и physical accessibility остаются отдельными gates. Фактическое live-состояние фиксируется в CI/server evidence, а не в этом runbook.
