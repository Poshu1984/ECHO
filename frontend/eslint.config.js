import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, "react-hooks": reactHooks },
    settings: { react: { version: "18.3" } },
    rules: {
      "react/jsx-uses-vars": "error",
      "react/jsx-uses-react": "off",
      "react/jsx-no-undef": "error",
      "react/jsx-key": "warn",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Tests run in Node, not the browser.
    files: ["src/**/*.test.js"],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["*.js", "scripts/**/*.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.node } },
  },
  {
    // Service-worker template: swCore.js is inlined in place of /*__CORE__*/
    // and __PRECACHE__ is replaced with a JSON array at build time.
    files: ["src/pwa/sw-template.js"],
    languageOptions: {
      sourceType: "script",
      globals: {
        ...globals.serviceworker,
        __PRECACHE__: "readonly",
        SHELL_PREFIX: "readonly",
        RUNTIME_CACHE: "readonly",
        routeFor: "readonly",
        cacheable: "readonly",
        cachesToDelete: "readonly",
        trimList: "readonly",
        cacheNameFor: "readonly",
        maxEntriesFor: "readonly",
        NAV_TIMEOUT_MS: "readonly",
      },
    },
  },
  {
    files: ["src/pwa/pwaPlugin.js"],
    languageOptions: { globals: { ...globals.node } },
  },
];
