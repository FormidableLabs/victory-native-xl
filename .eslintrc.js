// Reanimated >= 4.6 ignores these arrays on native and logs a warning;
// 4.4–4.5 use them only to decide when to restart the mapper.
const REANIMATED_DEPENDENCY_ARRAYS = [
  {
    selector:
      "CallExpression[callee.name=/^(useDerivedValue|useAnimatedStyle|useAnimatedProps)$/][arguments.length>1]",
    message:
      "Do not pass a dependency array: Reanimated tracks the worklet closure.",
  },
  {
    selector:
      "CallExpression[callee.name='useAnimatedReaction'][arguments.length>2]",
    message:
      "Do not pass a dependency array: Reanimated tracks the worklet closure.",
  },
];

const TS_COMMENTS = [
  "error",
  {
    "ts-expect-error": "allow-with-description",
    "ts-ignore": true,
    "ts-nocheck": true,
    minimumDescriptionLength: 10,
  },
];

const NO_CASTS = {
  "@typescript-eslint/consistent-type-assertions": [
    "error",
    { assertionStyle: "never" },
  ],
  "@typescript-eslint/no-non-null-assertion": "error",
  "@typescript-eslint/no-explicit-any": "error",
  "@typescript-eslint/ban-ts-comment": TS_COMMENTS,
};

module.exports = {
  env: {
    browser: true,
    es2021: true,
  },
  ignorePatterns: ["node_modules/", "**/node_modules/", "**/.docusaurus/**/*"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:import/recommended",
    "plugin:react/recommended",
    "plugin:prettier/recommended",
    "plugin:react-hooks/recommended",
  ],
  settings: {
    "import/resolver": {
      typescript: {},
    },
  },
  overrides: [
    {
      env: {
        node: true,
        browser: true,
      },
      files: [".eslintrc.{js,cjs}", "example/babel.config.js"],
      parserOptions: {
        sourceType: "script",
      },
    },
    {
      // The worklets Babel plugin captures imported values when a module
      // loads, so an import cycle can hand a worklet `undefined`.
      files: ["lib/src/**/*.{ts,tsx}"],
      // Without these, the import plugin skips TypeScript files when it
      // follows imports, and no-cycle finds nothing.
      settings: {
        "import/extensions": [".js", ".jsx", ".ts", ".tsx"],
        "import/parsers": { "@typescript-eslint/parser": [".ts", ".tsx"] },
      },
      rules: {
        // With the settings above this rule starts to parse package typings
        // and flags every `fc.`, `ts.` and `React.` member access.
        "import/no-named-as-default-member": "off",
        "import/no-cycle": "error",
        "import/no-restricted-paths": [
          "error",
          {
            basePath: __dirname,
            zones: [
              {
                target: [
                  "./lib/src/!(cartesian)/**",
                  "./lib/src/!(index).{ts,tsx}",
                ],
                from: "./lib/src/cartesian",
                message:
                  "Only cartesian/ and index.ts import cartesian/. Move code that other charts need to shared/ or utils/.",
              },
              {
                target: [
                  "./lib/src/!(polar|pie)/**",
                  "./lib/src/!(index).{ts,tsx}",
                ],
                from: ["./lib/src/polar", "./lib/src/pie"],
                message:
                  "Only polar/, pie/ and index.ts import polar/ or pie/. Move code that other charts need to shared/ or utils/.",
              },
              {
                target: "./lib/src/!(cartesian)/**",
                from: [
                  "./lib/test/press/pressHarness.ts",
                  "./lib/test/press/hitModeHarness.ts",
                ],
                message:
                  "These harnesses run the Cartesian press adapter: only cartesian/ tests use them.",
              },
              {
                target: "./lib/src/!(polar|pie)/**",
                from: "./lib/test/press/polarPressHarness.ts",
                message:
                  "This harness runs the polar press adapter: only polar/ and pie/ tests use it.",
              },
              {
                target: ["./lib/src/utils", "./lib/src/hooks"],
                from: "./lib/src/shared",
                message: "utils/ and hooks/ do not import shared/.",
              },
              {
                target: "./lib/src/types.ts",
                from: "./lib/src",
                message: "types.ts imports no other module in lib/src.",
              },
              {
                // index.ts re-exports every family, so an import of it
                // (as "../index" or "victory-native") gets past the zones.
                target: "./lib/src",
                from: "./lib/src/index.ts",
                message:
                  "Import the module itself, not the package entry index.ts.",
              },
            ],
          },
        ],
      },
    },
    {
      // Library code has no cast, `!` or `any`. A kept one has a
      // line-scoped disable that says what TypeScript cannot express.
      files: ["lib/src/**/*.{ts,tsx}"],
      excludedFiles: ["lib/src/**/*.test.{ts,tsx}"],
      parserOptions: {
        // lib/src alone: the root program (example, tests) adds ~4 s.
        project: "./lib/tsconfig.lint.json",
        tsconfigRootDir: __dirname,
      },
      rules: {
        ...NO_CASTS,
        "@typescript-eslint/no-unnecessary-type-assertion": "error",
      },
    },
    {
      // Users copy example code, so it meets the library's bar.
      files: ["example/**/*.{ts,tsx}", "website/examples/**/*.{ts,tsx}"],
      rules: NO_CASTS,
    },
    {
      // Tests may cast a fixture, but not build an object by assertion or
      // silence a type with `as never`. Index reads in assertions keep `!`.
      files: [
        "lib/src/**/*.test.{ts,tsx}",
        "lib/test/**/*.{ts,tsx}",
        "lib/type-tests/**/*.{ts,tsx}",
      ],
      rules: {
        "@typescript-eslint/consistent-type-assertions": [
          "error",
          { assertionStyle: "as", objectLiteralTypeAssertions: "never" },
        ],
        "@typescript-eslint/no-non-null-assertion": "off",
        "@typescript-eslint/ban-ts-comment": TS_COMMENTS,
        "no-restricted-syntax": [
          "error",
          ...REANIMATED_DEPENDENCY_ARRAYS,
          {
            selector: "TSAsExpression > TSNeverKeyword",
            message:
              "Use a typed fixture builder, or @ts-expect-error with a reason for invalid input.",
          },
        ],
      },
    },
    {
      // The harnesses that shared tests use stay free of chart families,
      // so a shared test never reaches cartesian/, polar/ or pie/.
      files: ["lib/test/viewport/**/*.ts", "lib/test/press/pressCore.ts"],
      rules: {
        "import/no-restricted-paths": [
          "error",
          {
            basePath: __dirname,
            zones: [
              {
                target: [
                  "./lib/test/viewport",
                  "./lib/test/press/pressCore.ts",
                ],
                from: [
                  "./lib/src/cartesian",
                  "./lib/src/polar",
                  "./lib/src/pie",
                ],
                message:
                  "Shared tests use this harness: import shared/ and utils/ only.",
              },
            ],
          },
        ],
      },
    },
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
  },
  plugins: [
    "@typescript-eslint",
    "react",
    "prettier",
    "@eslint-community/eslint-comments",
  ],
  rules: {
    "prettier/prettier": ["error"],
    // Every disable says why, after ` -- `.
    "@eslint-community/eslint-comments/require-description": [
      "error",
      { ignore: ["eslint-enable"] },
    ],
    "react/react-in-jsx-scope": 0,
    "@typescript-eslint/ban-ts-comment": 0,
    "@typescript-eslint/no-var-requires": "off",
    "@typescript-eslint/no-unused-vars": [
      "warn",
      {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_",
      },
    ],
    "import/named": "off",
    "import/namespace": "off",
    "import/order": [
      "error",
      {
        groups: ["builtin", "external", "internal"],
      },
    ],
    "import/no-unresolved": [
      2,
      { ignore: ["^@theme", "^@docusaurus", "^@site"] },
    ],
    "no-restricted-syntax": ["error", ...REANIMATED_DEPENDENCY_ARRAYS],
  },
};
