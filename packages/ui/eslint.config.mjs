import { defineConfig, globalIgnores } from "eslint/config";
import react from "eslint-plugin-react";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { classes, css, library } from "@rensaar/eslint-config";
import { functionLimits } from "../../function-limits.mjs";

// The package's boundary (ADR 045): components only, shown with made-up data.
// The app passes in the data, the words and the callbacks.
const OUTSIDE = {
  group: [
    "next",
    "next/*",
    "@clerk/*",
    "@solarlayout/*",
    "@/*",
    "**/web/**",
    "**/stories/**",
  ],
  message:
    "packages/ui holds components only: the app passes in data, words and callbacks (ADR 045).",
};
const SITE = {
  group: ["**/site", "**/site/**"],
  message:
    "map-base knows nothing about a site: site/site-map builds on it, never the reverse (ADR 045).",
};

const imports = (...patterns) => ({
  "no-restricted-imports": ["error", { patterns }],
});

/** The props a person reads or hears. */
const READ =
  "JSXAttribute[name.name=/^(aria-(label|description|placeholder|roledescription|valuetext)|alt|content|description|label|placeholder|title)$/]";
const WORDS = "Every word comes from the app, as data (ADR 045).";
const LIBRARY =
  "Don't pass on the library: the app imports a library part from the library (ADR 045).";

const source = ["src/**/*.{ts,tsx}"];
const all = ["src/**/*.{ts,tsx}", "stories/**/*.{ts,tsx}"];

export default defineConfig([
  globalIgnores(["storybook-static/**"]),
  { files: ["**/*.{ts,tsx}"], extends: [tseslint.configs.recommended] },
  { ...hooks.configs.flat.recommended, files: ["**/*.{ts,tsx}"] },
  // No written colour or size, and no class that the theme doesn't have.
  library(all),
  css(["stories/**/*.css"]),
  classes({ root: import.meta.dirname, theme: "stories/styles.css" }),
  {
    files: source,
    plugins: { react },
    rules: {
      ...imports(OUTSIDE),
      "react/jsx-no-literals": [
        "error",
        { noStrings: true, ignoreProps: true, allowedStrings: [] },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: `${READ} > Literal`, message: WORDS },
        {
          selector: `${READ} > JSXExpressionContainer > :matches(Literal, TemplateLiteral)`,
          message: WORDS,
        },
        {
          selector:
            ":matches(ExportNamedDeclaration, ExportAllDeclaration)[source.value=/^@rensaar\\u002F/]",
          message: LIBRARY,
        },
      ],
    },
  },
  { files: ["src/map-base/**/*.{ts,tsx}"], rules: imports(OUTSIDE, SITE) },
  ...functionLimits(all, {
    "src/map-base/MapNotices.tsx": { complexity: 41 },
    "src/map-base/use-drawing.ts": { lines: 283 },
    "src/site/edit-site/EditSite.tsx": { lines: 437, complexity: 44 },
    "src/site/import-wizard/ChangesStep.tsx": { lines: 247 },
    "src/site/shape-details/ObstacleFacts.tsx": { lines: 218, complexity: 30 },
    "src/site/shape-list/ShapeList.tsx": { lines: 493, complexity: 24 },
    "src/site/site-map/SiteMap.tsx": { lines: 945, complexity: 103 },
    "src/site/site-map/map-data.ts": { complexity: 23 },
    "src/site/site-map/map-overlay.ts": { complexity: 25 },
    "src/site/site-map/map-style.ts": { lines: 526 },
    "src/site/site-summary/SiteSummary.tsx": { lines: 259 },
  }),
]);
