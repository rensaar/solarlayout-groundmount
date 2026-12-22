import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import {
  app as designTokens,
  css as designTokensInCss,
} from "@rensaar/eslint-config";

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
  layer(
    ["app/**", "components/**", "lib/**"],
    [
      "@/infrastructure/*",
      "@/application/*/commands",
      "@/application/*/queries",
    ],
    "The UI reaches the domain through server/ (the composition root), never an adapter or use case directly.",
  ),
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
