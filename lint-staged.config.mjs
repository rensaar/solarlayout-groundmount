// Runs on `git commit` (.husky/pre-commit): format and lint the staged files.
// The full check, `make verify`, runs on `git push` (.husky/pre-push).
export default {
  "*.{js,mjs,cjs,ts,tsx,json,md,yaml,yml,css}": "prettier --write",
  "web/**/*.{ts,tsx,mjs}": "pnpm --dir web exec eslint --fix --max-warnings=0",
  "packages/ui/**/*.{ts,tsx,mjs}":
    "pnpm --dir packages/ui exec eslint --fix --max-warnings=0",
  // ktlint-gradle formats the whole backend; lint-staged re-stages only the
  // staged files it changed. Fast with the Gradle configuration cache.
  "backend/**/*.{kt,kts}": () =>
    "./backend/gradlew --quiet -p backend ktlintFormat",
};
