#!/usr/bin/env node
/**
 * Compile every component and hook in lib/src with React Compiler and fail
 * if any of them is skipped.
 *
 * Consumers never run the compiler on victory-native, so lib/src has to be
 * correct without it; this keeps it compilable anyway, so it can
 * be compiled later without rewrites. It uses the babel-plugin-react-compiler
 * and Babel that the example app's Expo toolchain already installs.
 *
 * Usage: node scripts/check-react-compiler.mjs [--verbose]
 */
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Resolve the toolchain from the example workspace, which declares Babel and
// gets the compiler through babel-preset-expo.
const require = createRequire(path.join(root, "example", "package.json"));
const babel = require("@babel/core");
const presetExpoRequire = createRequire(
  require.resolve("babel-preset-expo/package.json"),
);
const compiler = presetExpoRequire("babel-plugin-react-compiler");
const typescript = presetExpoRequire.resolve("@babel/preset-typescript");

const verbose = process.argv.includes("--verbose");

// Functions allowed to stay uncompiled, with the reason. A known skip that
// starts compiling fails the check too, so this list cannot go stale.
const KNOWN_SKIPS = {
  "lib/src/utils/usePrevious.ts":
    "deprecated in v45, removed in v46: returns the previous render's value, which needs a ref read during render",
};
const srcDir = path.join(root, "lib", "src");

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) walk(file);
    else if (/\.tsx?$/.test(name) && !/\.(test|d)\.tsx?$/.test(name)) {
      files.push(file);
    }
  }
};
walk(srcDir);

const compiled = [];
const skipped = [];
for (const file of files.sort()) {
  const relative = path.relative(root, file);
  babel.transformSync(readFileSync(file, "utf8"), {
    filename: file,
    babelrc: false,
    configFile: false,
    presets: [[typescript, { isTSX: true, allExtensions: true }]],
    plugins: [
      [
        compiler.default ?? compiler,
        {
          target: "19",
          panicThreshold: "none",
          logger: {
            logEvent(_filename, event) {
              const line = event.fnLoc?.start?.line;
              const name =
                event.fnName ?? (line ? `function at line ${line}` : "?");
              if (event.kind === "CompileSuccess") {
                compiled.push(`${relative}: ${name}`);
              } else if (
                event.kind === "CompileError" ||
                event.kind === "CompileSkip" ||
                event.kind === "PipelineError"
              ) {
                const reason =
                  event.detail?.reason ??
                  event.detail?.options?.reason ??
                  event.reason ??
                  event.kind;
                const at =
                  event.detail?.primaryLocation?.()?.start?.line ??
                  event.detail?.loc?.start?.line ??
                  event.detail?.options?.loc?.start?.line;
                skipped.push(
                  `${relative}: ${name}: ${reason}${at ? ` (line ${at})` : ""}`,
                );
              }
            },
          },
        },
      ],
    ],
  });
}

if (verbose) for (const entry of compiled) console.log(`compiled ${entry}`);

const unexpected = skipped.filter(
  (entry) => !Object.keys(KNOWN_SKIPS).some((file) => entry.startsWith(file)),
);
const stale = Object.keys(KNOWN_SKIPS).filter(
  (file) => !skipped.some((entry) => entry.startsWith(file)),
);
for (const entry of skipped) {
  const file = Object.keys(KNOWN_SKIPS).find((known) =>
    entry.startsWith(known),
  );
  console.log(
    `skipped  ${entry}${file ? ` [known: ${KNOWN_SKIPS[file]}]` : ""}`,
  );
}
for (const file of stale) {
  console.log(`known skip ${file} now compiles: remove it from KNOWN_SKIPS`);
}
console.log(
  `React Compiler: ${compiled.length} compiled, ${skipped.length} skipped (${unexpected.length} unexpected)`,
);
process.exit(unexpected.length === 0 && stale.length === 0 ? 0 : 1);
