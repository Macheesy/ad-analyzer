import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";
import { jsdoc } from "eslint-plugin-jsdoc";

export default defineConfig([
  {
    files: ["apps/*/src/**/*.{ts,tsx}", "libs/*/src/**/*.{ts,tsx}"],
    plugins: { js},
    extends: [
      "js/recommended",
      ...tseslint.configs.recommendedTypeChecked
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        project: "./tsconfig.eslint.json"
      }
    },
    ignores: ["**/dist/**",],
  }, 
  jsdoc({config: 'flat/recommended', files: ["apps/**/*.{ts,tsx}"]}),
  {
    files: ["apps/web-interface/src/**/*.{ts,tsx}"],
    extends: [
      tseslint.configs.disableTypeChecked
    ],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
    },
    languageOptions: {
      parserOptions: {
        project: "apps/web-interface/tsconfig.eslint.json"
      }
    }
    },
]);

