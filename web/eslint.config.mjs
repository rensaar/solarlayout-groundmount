import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import {
  app as designTokens,
  css as designTokensInCss,
} from "@rensaar/eslint-config";
import { functionLimits } from "../function-limits.mjs";

// The reference app's layers, enforced. Dependencies point inward:
// app and components → server → application → domain; infrastructure (here,
// the generated API client) implements the inner layers' ports. Business
// rules live in the backend only: application/ holds view logic, and domain/
// holds only types the views need. See web/CLAUDE.md.
const layer = (files, forbidden, why) => ({
  files,
  ignores: ["**/*.test.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: forbidden, message: why }] },
    ],
  },
});

const UI_FORBIDS = [
  "@/infrastructure/*",
  "@/application/*/commands",
  "@/application/*/queries",
];
const UI_REACHES =
  "The UI reaches the domain through server/ (the composition root), never an adapter or use case directly.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  layer(
    ["domain/**"],
    [
      "@/application/*",
      "@/infrastructure/*",
      "@/server/*",
      "@/app/*",
      "@/components/*",
      "@/lib/*",
      "next",
      "next/*",
      "react",
      "react/*",
      "zod",
    ],
    "The domain is plain TypeScript: it depends on nothing outside domain/.",
  ),
  layer(
    ["application/**"],
    [
      "@/infrastructure/*",
      "@/server/*",
      "@/app/*",
      "@/components/*",
      "next",
      "next/*",
      "react",
      "react/*",
    ],
    "Use cases depend only on the domain and their own ports.",
  ),
  layer(
    ["infrastructure/**"],
    [
      "@/server/*",
      "@/app/*",
      "@/components/*",
      "next",
      "next/*",
      "react",
      "react/*",
    ],
    "Adapters implement ports; they don't know about the framework or the UI.",
  ),
  layer(["app/**", "components/**", "lib/**"], UI_FORBIDS, UI_REACHES),
  {
    // The session token lasts a minute, and an action with an ended one is
    // lost. So a component sends every Server Action through lib/send.ts: it
    // imports those of components/*/actions.ts, or wraps those that a page
    // gives it in its `actions` prop.
    files: ["components/**"],
    ignores: ["components/*/actions.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: UI_FORBIDS, message: UI_REACHES },
            {
              group: ["@/app/**/actions", "@/app/**/*-actions"],
              message:
                "A Server Action goes through lib/send.ts: import it from the folder's actions.ts.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            ":not(CallExpression[callee.name=/^(sent|read)$/]) > MemberExpression[object.name='actions']",
          message:
            "Wrap the action in sent() or read() of lib/send.ts, which checks the session first.",
        },
      ],
    },
  },
  // The design system's rule "nothing invented" (web/CLAUDE.md), in the code
  // and in the CSS.
  designTokens(),
  designTokensInCss(),
  {
    // Every word a person reads comes from messages/en.json, so the voice
    // linter checks it (web/CLAUDE.md). Props such as className are code.
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        { noStrings: true, ignoreProps: true, allowedStrings: [] },
      ],
    },
  },
  ...functionLimits(["**/*.{ts,tsx}"], {
    "app/(marketing)/page.tsx": { lines: 155 },
    "application/site/overlap-question.ts": { complexity: 33 },
    "components/site/import-wizard/import-wizard.tsx": {
      lines: 228,
      complexity: 31,
    },
    "components/site/import-wizard/questions.ts": { complexity: 21 },
    "components/site/import-wizard/use-boundary.tsx": {
      lines: 430,
      complexity: 40,
    },
    "components/site/import-wizard/use-check.tsx": {
      lines: 433,
      complexity: 36,
    },
    "components/site/import-wizard/use-obstacles.tsx": {
      lines: 545,
      complexity: 56,
    },
    "components/site/site-edit.tsx": { lines: 565, complexity: 74 },
    "components/site/use-overlap-question.tsx": { complexity: 29 },
    "infrastructure/api-site.ts": { lines: 385 },
  }),
  globalIgnores([
    ".next/**",
    ".next-agent/**",
    ".next-e2e/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
