# AGENTS.md

Правила работы с проектом. Прочитайте перед внесением изменений.

## Команды

Все команды — задачи mise (версии инструментов зафиксированы в `mise.toml`):

- `mise run install` — установить зависимости (pnpm workspaces)
- `mise run dev` — поднять backend и frontend как daemons; управление: `mise daemons ls`, `mise daemons logs <имя>`, `mise daemons stop`
- `mise run check` — все проверки: линтер, форматирование, типы, дрейф генерации, тесты, браузерный e2e, сборка фронтенда. Единая команда для локального прогона и CI
- `mise run lint` / `mise run fix` — проверить / исправить (hk: oxlint + oxfmt)
- `mise run typecheck` — проверка типов backend, frontend и e2e
- `mise run test` — тесты backend и frontend (Vitest)
- `mise run e2e` — браузерный сквозной сценарий (Playwright: реальный backend и собранный фронтенд); входит в `check`, запускается и отдельно; быстрые проверки (`mise run test`) его не содержат
- `mise run openapi` — регенерация `contract/openapi.yaml` из TypeSpec и SDK фронтенда
- `mise run openapi-drift` — регенерация и проверка, что закоммиченные артефакты (`contract/openapi.yaml`, `frontend/src/api`) не устарели; входит в `check`

## Устройство проекта

- `contract/` — TypeSpec-контракт (`main.tsp`), единственный источник правды об API. Компиляция создаёт `contract/openapi.yaml`.
- `backend/` — Fastify + TypeScript. Маршруты и валидация генерируются из OpenAPI плагином `@platformatic/fastify-openapi-glue`; операции реализуются в `backend/src/service.ts` по `operationId`.
- `frontend/` — React + Vite + shadcn/ui. `frontend/src/api/` — SDK, сгенерированный `@hey-api/openapi-ts`; не редактировать руками.

После изменения контракта: `mise run openapi`, затем реализуйте новые операции в `backend/src/service.ts`.

## Коммиты

Формат Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`. Каждый коммит ссылается на реализуемый тикет: номер тикета в скобках в конце заголовка. Пример: `feat: add meeting types endpoint (#2)`. GitHub привязывает такой коммит к тикету автоматически. Сообщение проверяет commitlint в commit-msg хуке.

## Прочее

- Сгенерированные файлы (`contract/openapi.yaml`, `frontend/src/api/`) коммитятся, но не правятся руками — только регенерацией.
- Порты: dev — backend 3000, frontend 5173; e2e — backend 3210, frontend 4173 (цель прокси `/api` задаётся переменной `BACKEND_PORT`, по умолчанию 3000).

## Agent skills

Скиллы набора mattpocock/skills лежат в `.agents/skills/` и вызываются по имени («Запусти скилл wayfinder») или ссылкой на файл (`@.agents/skills/<name>/SKILL.md`).

### Issue tracker

Задачи и спецификации живут в GitHub Issues этого репозитория, работа через `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Пять канонических ролей триажа используют метки по умолчанию (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: словарь предметной области — `GLOSSARY.md` в корне репозитория, решения (ADR) — `docs/adr/`. See `docs/agents/domain.md`.
