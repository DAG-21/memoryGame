import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // This app fetches from a separate Express/MongoDB backend via plain
      // fetch() + polling instead of a data-fetching library (SWR/React
      // Query) - out of scope for a DBMS-focused course project. That
      // pattern is exactly the "synchronize with an external system" case
      // React's own docs list as a valid effect use, so the React
      // Compiler-oriented set-state-in-effect rule is disabled here.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
