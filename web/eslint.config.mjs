import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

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

// The design system's rule "nothing invented" (web/CLAUDE.md): colours, sizes
// and spacing come only from the theme utilities of @rensaar/ui/theme.css.
// These patterns find a raw value in any string or template in the code.
const RAW_STYLE_VALUES = [
  {
    pattern: String.raw`#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])`,
    message:
      "A hex colour. Use a theme colour utility from @rensaar/ui/theme.css.",
  },
  {
    pattern: String.raw`\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(`,
    message:
      "A colour function. Use a theme colour utility from @rensaar/ui/theme.css.",
  },
  {
    pattern: String.raw`\b\d+(?:\.\d+)?px\b`,
    message: "A size in px. Use a theme size or spacing utility.",
  },
  {
    pattern: String.raw`[\w:]-\[[^\]]*\]|(?:^|\s)\[[\w-]+:[^\]]+\]`,
    message:
      "An arbitrary Tailwind value in square brackets. Use a theme utility.",
  },
];

const rawStyleSelectors = RAW_STYLE_VALUES.flatMap(({ pattern, message }) => [
  { selector: `Literal[value=/${pattern}/]`, message },
  { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
]);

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
  {
    files: ["**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...rawStyleSelectors] },
  },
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
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
