#!/usr/bin/env node
/**
 * Fail if a TypeScript or JavaScript code fence in the docs has a type cast:
 * `value as T` (other than `as const`) or `<T>value`. Users copy these
 * snippets, so they show code whose types flow without casts.
 *
 * Usage: node scripts/check-doc-casts.mjs [file.md ...]
 * With no files it checks every .md and .mdx file under website/docs.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const KINDS = new Map([
  ["ts", ts.ScriptKind.TS],
  ["typescript", ts.ScriptKind.TS],
  ["tsx", ts.ScriptKind.TSX],
  ["js", ts.ScriptKind.JS],
  ["javascript", ts.ScriptKind.JS],
  ["jsx", ts.ScriptKind.JSX],
]);

const markdownFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return markdownFiles(file);
    return /\.mdx?$/.test(name) ? [file] : [];
  });

/** Each fenced block: its language, first code line (1-based) and code. */
const fences = (text) => {
  const lines = text.split("\n");
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const open = /^(\s*)(`{3,}|~{3,})\s*([\w-]*)/.exec(lines[i]);
    if (!open) continue;
    const [, indent, marker, lang] = open;
    let end = i + 1;
    while (
      end < lines.length &&
      !(
        lines[end].startsWith(indent) &&
        lines[end].trim().startsWith(marker) &&
        lines[end].trim().replace(/[`~]/g, "") === ""
      )
    ) {
      end++;
    }
    const code = lines
      .slice(i + 1, end)
      .map((line) =>
        line.startsWith(indent) ? line.slice(indent.length) : line,
      )
      .join("\n");
    blocks.push({ lang: lang.toLowerCase(), line: i + 2, code });
    i = end;
  }
  return blocks;
};

const isAsConst = (node) =>
  ts.isTypeReferenceNode(node.type) &&
  ts.isIdentifier(node.type.typeName) &&
  node.type.typeName.text === "const";

const parse = (code, kind) =>
  ts.createSourceFile("fence", code, ts.ScriptTarget.Latest, true, kind);

/** A `ts` fence that holds JSX parses as TSX, so `<Chart>` is no cast. */
const parseFence = (code, kind) => {
  const source = parse(code, kind);
  if (kind !== ts.ScriptKind.TS || source.parseDiagnostics.length === 0) {
    return source;
  }
  const tsx = parse(code, ts.ScriptKind.TSX);
  return tsx.parseDiagnostics.length === 0 ? tsx : source;
};

const castsIn = ({ lang, code }) => {
  const kind = KINDS.get(lang);
  if (kind === undefined) return [];
  const source = parseFence(code, kind);
  const found = [];
  const visit = (node) => {
    if (
      (ts.isAsExpression(node) && !isAsConst(node)) ||
      ts.isTypeAssertionExpression(node)
    ) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      found.push({ line, text: node.getText().split("\n")[0] });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

const files = process.argv.slice(2).length
  ? process.argv.slice(2).map((file) => path.resolve(file))
  : markdownFiles(path.join(root, "website", "docs"));

let count = 0;
for (const file of files) {
  for (const block of fences(readFileSync(file, "utf8"))) {
    for (const cast of castsIn(block)) {
      count++;
      console.error(
        `${path.relative(root, file)}:${block.line + cast.line}: ${cast.text}`,
      );
    }
  }
}

if (count > 0) {
  console.error(
    `\n${count} cast(s) in docs code fences. Show code whose types flow without casts.`,
  );
  process.exit(1);
}
console.log(`No casts in the code fences of ${files.length} docs files.`);
