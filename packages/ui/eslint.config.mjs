import { defineConfig, globalIgnores } from "eslint/config";
import react from "eslint-plugin-react";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { css, library } from "@rensaar/eslint-config";

const WHY =
  "packages/ui holds components only: the app passes in data, words and callbacks.";

export default defineConfig([
  globalIgnores(["storybook-static/**"]),
  { files: ["**/*.{ts,tsx}"], extends: [tseslint.configs.recommended] },
  { ...hooks.configs.flat.recommended, files: ["**/*.{ts,tsx}"] },
  library(["src/**/*.{ts,tsx}", "stories/**/*.{ts,tsx}"]),
  css(["stories/**/*.css"]),
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { react },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "next",
                "next/*",
                "@clerk/*",
                "@solarlayout/*",
                "@/*",
                "**/web/**",
                "**/stories/**",
              ],
              message: WHY,
            },
          ],
        },
      ],
      // Every word a person reads comes from the app's catalog.
      "react/jsx-no-literals": [
        "error",
        { noStrings: true, ignoreProps: true, allowedStrings: [] },
      ],
    },
  },
]);
