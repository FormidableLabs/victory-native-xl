/**
 * Webpack loader for example files imported with a query:
 *
 * - `import example from "./Example.tsx?live"`: the source text (rendered on
 *   the server, so the code shows without JavaScript) and `load`, which
 *   imports the component only when the browser asks for it.
 * - `import source from "./Example.tsx?raw"`: the source text only.
 * - `import load from "./Example.tsx?lazy"`: only `load`, which imports the
 *   file when the browser asks for it. The Gallery pages use it (see
 *   gallery-pages.js).
 *
 * It runs in the pitch phase and reads the file itself, so the other
 * loaders for `.tsx` (Babel) never change the text readers see.
 *
 * A live example also exports `title` and `summary`, the accessible name
 * and description of its chart. They come from the doc comment right above
 * `export default function`: a title, a blank line, then the summary.
 */
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "../..");

const DOC_COMMENT =
  /\/\*\*\r?\n((?:[ \t]*\*(?!\/).*\r?\n)*)[ \t]*\*\/\r?\nexport default function/;

function readMeta(source) {
  if (!/^export default function\b/m.test(source)) {
    return { error: "export the example as `export default function Name()`" };
  }
  const match = DOC_COMMENT.exec(source);
  if (!match) {
    return {
      error:
        "put a doc comment (`/**`, each line starting with `*`, then `*/`) right above `export default function`",
    };
  }
  const paragraphs = match[1]
    .split(/\r?\n/)
    .map((line) => line.replace(/^[ \t]*\* ?/, "").trim())
    .join("\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (paragraphs.length !== 2) {
    return {
      error: `the doc comment above \`export default function\` has ${paragraphs.length} paragraphs; it needs 2: a title, a blank line, then a one-paragraph summary`,
    };
  }
  return { title: paragraphs[0], summary: paragraphs[1] };
}

module.exports = function liveExampleLoader() {};

// The plugin groups chunks named `live-*` apart from the site's own.
const chunkName = (repoPath) =>
  `live-example-${repoPath
    .replace(/^website\/examples\//, "")
    .replace(/\.[jt]sx?$/, "")
    .replace(/[^A-Za-z0-9]+/g, "-")}`;

const repoPathOf = (resourcePath) =>
  path.relative(repoRoot, resourcePath).split(path.sep).join("/");

module.exports.pitch = function pitch() {
  if (this.resourceQuery === "?lazy") {
    // Only the import: the file is not read, so its doc comment is free.
    return `export default function load() {
  return import(/* webpackChunkName: ${JSON.stringify(chunkName(repoPathOf(this.resourcePath)))} */ ${JSON.stringify(this.resourcePath)});
}`;
  }
  this.addDependency(this.resourcePath);
  const source = fs.readFileSync(this.resourcePath, "utf8");
  const lines = [`export const source = ${JSON.stringify(source)};`];
  if (/\blive\b/.test(this.resourceQuery)) {
    const repoPath = repoPathOf(this.resourcePath);
    const meta = readMeta(source);
    if (meta.error) {
      throw new Error(
        `${repoPath}: ${meta.error}. Screen readers use the title and summary as the chart's name and description.`,
      );
    }
    lines.push(
      `export const path = ${JSON.stringify(repoPath)};`,
      `export const title = ${JSON.stringify(meta.title)};`,
      `export const summary = ${JSON.stringify(meta.summary)};`,
      `export const load = () => import(/* webpackChunkName: ${JSON.stringify(chunkName(repoPath))} */ ${JSON.stringify(this.resourcePath)});`,
      "export default { source, path, title, summary, load };",
    );
  } else {
    lines.push("export default source;");
  }
  return lines.join("\n");
};
