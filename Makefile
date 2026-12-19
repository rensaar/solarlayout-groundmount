# The only entry point for local work. Each target is a thin wrapper over
# Gradle, pnpm or Docker Compose; DEVELOPMENT.md explains each one.

# .env holds local settings and secrets (copy .env.example). Exported so that
# Compose and the backend see the same values.
-include .env

# A profile overrides ports, database and build folder, so that 2 stacks run
# side by side from 1 checkout. `make dev` is a person's; `make dev-agent`
# reads profiles/agent.env too (DEVELOPMENT.md, "Local profiles"; ADR 029).
PROFILE ?=
ifneq ($(PROFILE),)
include profiles/$(PROFILE).env
endif
WEB_PORT ?= 3000
DATABASE_NAME ?= $(POSTGRES_DB)
export

GRADLE := ./backend/gradlew -p backend

.DEFAULT_GOAL := help
.PHONY: help dev dev-agent verify test new-context db-reset db-reset-agent db-up db-create dev-backend dev-web

help: ## List the targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-15s %s\n", $$1, $$2}'

dev: db-up db-create ## Start the database, then the backend and the web app together
	@$(MAKE) --no-print-directory -j 2 dev-backend dev-web

dev-agent: ## The same, on the agent profile's ports and database, for Claude Code
	@$(MAKE) --no-print-directory dev PROFILE=agent

verify: ## Every check: formatting, guardrails, lint, types, all tests (runs on git push)
	pnpm format:check
	pnpm lint:contracts
	pnpm lint:voice
	./scripts/check-migrations.sh
	./scripts/check-library-version.sh
	$(GRADLE) check
	pnpm --filter @solarlayout/api-client generate
	pnpm --filter @solarlayout/api-client typecheck
	pnpm --filter @solarlayout/ui lint
	pnpm --filter @solarlayout/ui typecheck
	pnpm --filter @solarlayout/ui test
	pnpm --filter web lint
	pnpm --filter web typecheck
	pnpm --filter web test
	pnpm --filter web test:e2e

test: ## Unit and integration tests only: backend and web, no browser
	$(GRADLE) test
	pnpm --filter web test

new-context: ## Scaffold a bounded context: make new-context NAME=site-survey (docs/how-to/add-a-context.md)
	@./scripts/new-context.sh "$(NAME)"

db-reset: ## Delete the local database and start it empty
ifeq ($(DATABASE_NAME),$(POSTGRES_DB))
	docker compose down --volumes
	docker compose up --detach --wait
else
	docker compose exec -T db dropdb -U "$(POSTGRES_USER)" --if-exists --force "$(DATABASE_NAME)"
	@$(MAKE) --no-print-directory db-create
endif

db-reset-agent: ## Empty the agent profile's database only
	@$(MAKE) --no-print-directory db-reset PROFILE=agent

db-up:
	docker compose up --detach --wait

# Compose creates POSTGRES_DB; a profile's own database is created here, once.
db-create:
ifneq ($(DATABASE_NAME),$(POSTGRES_DB))
	@docker compose exec -T db psql -U "$(POSTGRES_USER)" -d "$(POSTGRES_DB)" -tAc "select 1 from pg_database where datname = '$(DATABASE_NAME)'" | grep -q 1 \
		|| docker compose exec -T db createdb -U "$(POSTGRES_USER)" "$(DATABASE_NAME)"
endif

dev-backend:
	$(GRADLE) :bootstrap:bootRun

dev-web:
	pnpm --filter web dev --port $(WEB_PORT)
