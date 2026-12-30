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
STORYBOOK_PORT ?= 6007
DATABASE_NAME ?= $(POSTGRES_DB)
export

GRADLE := ./backend/gradlew -p backend

.DEFAULT_GOAL := help
.PHONY: help dev dev-agent verify test growth image jar container storybook storybook-agent new-context db-reset db-reset-agent db-up db-create dev-backend dev-web

help: ## List the targets
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-15s %s\n", $$1, $$2}'

dev: db-up db-create ## Start the database, then the backend and the web app together
	@$(MAKE) --no-print-directory -j 2 dev-backend dev-web

dev-agent: ## The same, on the agent profile's ports and database, for Claude Code
	@$(MAKE) --no-print-directory dev PROFILE=agent

verify: ## Every check: formatting, guardrails, lint, types, all tests (before a merge)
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

test: ## Unit and integration tests only: backend, product components and web, no browser
	$(GRADLE) test
	pnpm --filter @solarlayout/ui test --project unit
	pnpm --filter web test

growth: ## Stress tests, by hand when an algorithm is new or changed, never in CI (docs/how-to/run-a-stress-test.md)
	$(GRADLE) stressTest

image: jar container ## The backend's container image for arm64, as groundmount/backend:local

jar: ## The backend's jar with the commit in it, the first half of make image
	$(GRADLE) :bootstrap:bootJar -Pcommit=$$(git rev-parse HEAD)

container: ## The image from the jar that is there, the second half of make image
	docker build --platform linux/arm64 --tag groundmount/backend:local backend/bootstrap

storybook: ## The product components of packages/ui, on http://localhost:6007
	pnpm --filter @solarlayout/ui storybook --port $(STORYBOOK_PORT)

storybook-agent: ## The same, on the agent profile's port 6107, for Claude Code
	@$(MAKE) --no-print-directory storybook PROFILE=agent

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
