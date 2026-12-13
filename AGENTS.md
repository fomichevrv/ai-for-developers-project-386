# AGENTS.md

Правила работы с проектом. Прочитайте перед внесением изменений.

## Команды

Все команды — задачи mise (версии инструментов зафиксированы в `mise.toml`):

- `mise run install` — установить зависимости (pnpm workspaces)
- `mise run dev` — поднять backend и frontend как daemons; управление: `mise daemons ls`, `mise daemons logs <имя>`, `mise daemons stop`
- `mise run check` — все проверки: линтер, форматирование, типы, тесты, сборка фронтенда. Единая команда для локального прогона и CI
- `mise run lint` / `mise run fix` — проверить / исправить (hk: oxlint + oxfmt)
- `mise run typecheck` — проверка типов backend и frontend
- `mise run test` — тесты backend (Vitest)
- `mise run openapi` — регенерация `contract/openapi.yaml` из TypeSpec и SDK фронтенда

## Устройство проекта

- `contract/` — TypeSpec-контракт (`main.tsp`), единственный источник правды об API. Компиляция создаёт `contract/openapi.yaml`.
- `backend/` — Fastify + TypeScript. Маршруты и валидация генерируются из OpenAPI плагином `@platformatic/fastify-openapi-glue`; операции реализуются в `backend/src/service.ts` по `operationId`.
- `frontend/` — React + Vite + shadcn/ui. `frontend/src/api/` — SDK, сгенерированный `@hey-api/openapi-ts`; не редактировать руками.

После изменения контракта: `mise run openapi`, затем реализуйте новые операции в `backend/src/service.ts`.

## Коммиты

Формат Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`. Пример: `feat: add meeting types endpoint`. Сообщение проверяет commitlint в commit-msg хуке.

## Прочее

- Сгенерированные файлы (`contract/openapi.yaml`, `frontend/src/api/`) коммитятся, но не правятся руками — только регенерацией.
- Порты: backend 3000, frontend 5173 (прокси `/api` настроен в Vite).
