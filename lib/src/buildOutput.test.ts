import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const libDir = path.dirname(srcDir);

const { config } = ts.readConfigFile(
  path.join(libDir, "tsconfig.build.json"),
  ts.sys.readFile,
);
const { options } = ts.parseJsonConfigFileContent(config, ts.sys, libDir);

const sourceFiles = fs
  .readdirSync(srcDir, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/\.(test|d)\.tsx?$/.test(file));

// `dist` is what bundlers without a JSX transform (webpack, Vite, Node) load,
// so every emitted file must be plain JavaScript.
describe("build output", () => {
  it.each(sourceFiles)("emits plain JavaScript for %s", (file) => {
    const fileName = path.join(srcDir, file);
    const { outputText } = ts.transpileModule(
      fs.readFileSync(fileName, "utf8"),
      { compilerOptions: options, fileName },
    );

    expect(() => new vm.Script(outputText, { filename: file })).not.toThrow();
  });
});
