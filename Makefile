# The only entry point for local work. Each target is a thin wrapper over
# Gradle, pnpm or Docker Compose; DEVELOPMENT.md explains each one.

# .env holds local settings and secrets (copy .env.example). Exported so that
# Compose and the backend see the same values.
-include .env
export

GRADLE := ./backend/gradlew -p backend

.DEFAULT_GOAL := help
.PHONY: help dev verify test db-reset db-up dev-backend dev-web

help: ## List the targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-10s %s\n", $$1, $$2}'

dev: db-up ## Start the database, then the backend and the web app together
	@$(MAKE) --no-print-directory -j 2 dev-backend dev-web

verify: ## Every check: formatting, guardrails, lint, types, all tests (runs on git push)
	pnpm format:check
	pnpm lint:contracts
	pnpm lint:voice
	./scripts/check-migrations.sh
	$(GRADLE) check
	pnpm --filter @solarlayout/api-client generate
	pnpm --filter @solarlayout/api-client typecheck
	pnpm --filter web lint
	pnpm --filter web typecheck
	pnpm --filter web test
	pnpm --filter web test:e2e

test: ## Unit and integration tests only: backend and web, no browser
	$(GRADLE) test
	pnpm --filter web test

db-reset: ## Delete the local database and start it empty
	docker compose down --volumes
	docker compose up --detach --wait

db-up:
	docker compose up --detach --wait

dev-backend:
	$(GRADLE) :bootstrap:bootRun

dev-web:
	pnpm --filter web dev
