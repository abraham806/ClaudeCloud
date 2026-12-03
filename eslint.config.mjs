import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    // Rule #7: src/core must stay pure TypeScript (reused later by the Expo app).
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react-*", "react/*"],
              message: "src/core doit rester du TypeScript pur.",
            },
            { group: ["next", "next/*"], message: "src/core doit rester du TypeScript pur." },
            { group: ["@supabase/*"], message: "src/core doit rester du TypeScript pur." },
            {
              group: ["@/server/*", "@/app/*", "@/components/*"],
              message: "src/core ne dépend d'aucune autre couche.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "sensi-codm/**",
  ]),
]);

export default eslintConfig;
