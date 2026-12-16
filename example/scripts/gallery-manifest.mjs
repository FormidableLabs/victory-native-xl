#!/usr/bin/env node
/**
 * Generate the Gallery manifest and its llms.txt index from the `meta`
 * object each Gallery example exports, or check that they are current.
 *
 *   node example/scripts/gallery-manifest.mjs           write both files
 *   node example/scripts/gallery-manifest.mjs --check   fail on any drift
 *
 * Inputs: example/gallery/sections.json and every
 * example/app/gallery/<section>/<example>.tsx. Outputs:
 * example/gallery.manifest.json and example/llms.txt.
 *
 * The check fails when a file has no `meta`, when `meta` is not a plain
 * literal, when `id`, `section` or `route` do not match the file path,
 * when `apis` differs from the names the file imports from
 * "victory-native", when an `apis` entry is not a victory-native export,
 * or when the written files differ from a fresh generation.
 */
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const exampleDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const root = path.resolve(exampleDir, "..");
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");

const galleryDir = path.join(exampleDir, "app", "gallery");
const sectionsFile = path.join(exampleDir, "gallery", "sections.json");
const libIndex = path.join(root, "lib", "src", "index.ts");
const manifestFile = path.join(exampleDir, "gallery.manifest.json");
const llmsFile = path.join(exampleDir, "llms.txt");

const META_KEYS = [
  "id",
  "title",
  "summary",
  "section",
  "chartType",
  "apis",
  "features",
  "themes",
  "route",
];

const errors = [];
const fail = (file, message) =>
  errors.push(`${path.relative(root, file)}: ${message}`);

const parse = (file) =>
  ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

/** Every name `lib/src/index.ts` exports. */
const libraryExports = () => {
  const names = new Set();
  for (const statement of parse(libIndex).statements) {
    if (!ts.isExportDeclaration(statement)) continue;
    const clause = statement.exportClause;
    if (!clause || !ts.isNamedExports(clause)) {
      fail(libIndex, "uses `export *`; list the names instead");
      continue;
    }
    for (const element of clause.elements) names.add(element.name.text);
  }
  return names;
};

/** A plain literal as a JSON value, or an error for anything computed. */
const literal = (node, file) => {
  while (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
  ) {
    node = node.expression;
  }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.map((element) => literal(element, file));
  }
  if (ts.isObjectLiteralExpression(node)) {
    const value = {};
    for (const property of node.properties) {
      if (
        !ts.isPropertyAssignment(property) ||
        !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
      ) {
        throw new Error(`meta has a computed, spread or method property`);
      }
      value[property.name.text] = literal(property.initializer, file);
    }
    return value;
  }
  throw new Error(`meta is not a plain literal (${ts.SyntaxKind[node.kind]})`);
};

/** The file's `meta` literal and the names it imports from victory-native. */
const readExample = (file) => {
  const source = parse(file);
  let meta;
  const imports = [];
  for (const statement of source.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === "victory-native"
    ) {
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) {
        fail(file, "import victory-native names one by one");
        continue;
      }
      for (const element of bindings.elements) {
        imports.push((element.propertyName ?? element.name).text);
      }
    }
    if (
      ts.isVariableStatement(statement) &&
      statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          declaration.name.text === "meta"
        ) {
          try {
            meta = literal(declaration.initializer, file);
          } catch (error) {
            fail(file, error.message);
            meta = null;
          }
        }
      }
    }
  }
  if (meta === undefined) fail(file, "exports no `meta`");
  return { meta, imports: [...new Set(imports)].sort() };
};

const sameList = (a, b) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

const generate = () => {
  const exportsSet = libraryExports();
  const sections = JSON.parse(readFileSync(sectionsFile, "utf8"));
  const sectionIds = new Set(sections.map((section) => section.id));

  // Expo Router serves every file here as a route, so only the index, the
  // layout and section folders may sit at the top, and a section folder
  // holds only examples (`<slug>.tsx`) and `_`-prefixed helpers.
  for (const entry of readdirSync(galleryDir, { withFileTypes: true })) {
    const file = path.join(galleryDir, entry.name);
    if (entry.isDirectory()) {
      if (!sectionIds.has(entry.name)) {
        fail(file, "is not in gallery/sections.json");
        continue;
      }
      for (const inner of readdirSync(file, { withFileTypes: true })) {
        if (inner.name.startsWith("_")) continue;
        if (inner.isDirectory() || !inner.name.endsWith(".tsx")) {
          fail(
            path.join(file, inner.name),
            "is not an example; use <section>/<slug>.tsx or a _-prefixed name",
          );
        }
      }
    } else if (!["index.tsx", "_layout.tsx"].includes(entry.name)) {
      fail(file, "is not an example; move it into a section folder");
    }
  }

  const manifestSections = sections.map((section) => {
    const dir = path.join(galleryDir, section.id);
    const files = existsSync(dir)
      ? readdirSync(dir)
          .filter((name) => name.endsWith(".tsx") && !name.startsWith("_"))
          .sort()
      : [];
    const examples = [];
    for (const name of files) {
      const file = path.join(dir, name);
      const { meta, imports } = readExample(file);
      if (!meta) continue;
      if (typeof meta !== "object" || Array.isArray(meta)) {
        fail(file, "meta is not an object literal");
        continue;
      }
      const slug = name.replace(/\.tsx$/, "");
      const expected = {
        id: `${section.id}/${slug}`,
        section: section.id,
        route: `/gallery/${section.id}/${slug}`,
      };
      for (const [key, value] of Object.entries(expected)) {
        if (meta[key] !== value) {
          fail(
            file,
            `meta.${key} is ${JSON.stringify(meta[key])}, expected ${JSON.stringify(value)}`,
          );
        }
      }
      const missing = META_KEYS.filter((key) => !(key in meta));
      const extra = Object.keys(meta).filter((key) => !META_KEYS.includes(key));
      if (missing.length) fail(file, `meta lacks ${missing.join(", ")}`);
      if (extra.length) fail(file, `meta has unknown ${extra.join(", ")}`);
      const notLists = ["apis", "features", "themes"].filter(
        (key) => key in meta && !Array.isArray(meta[key]),
      );
      if (notLists.length) {
        fail(file, `meta.${notLists.join(", meta.")} must be an array`);
      }
      if (missing.length || notLists.length) continue;
      const apis = meta.apis;
      for (const api of apis) {
        if (!exportsSet.has(api))
          fail(file, `meta.apis: ${api} is not a victory-native export`);
      }
      if (!sameList(apis, imports)) {
        fail(
          file,
          `meta.apis must list the victory-native imports, sorted: ${JSON.stringify(imports)}`,
        );
      }
      examples.push({
        ...Object.fromEntries(META_KEYS.map((key) => [key, meta[key]])),
        file: path.relative(root, file),
        link: path.relative(exampleDir, file),
      });
    }
    return { ...section, examples };
  });

  const manifest = {
    $comment:
      "Generated by `yarn workspace example gallery:manifest` from each example's `meta`. Do not edit.",
    sections: manifestSections.map((section) => ({
      ...section,
      examples: section.examples.map(({ link: _link, ...example }) => example),
    })),
  };

  const llms = [
    "# Victory Native XL Gallery",
    "",
    "> One-file examples for victory-native. Each file reads on its own: its",
    "> data import, its chart, and the Gallery theme hook (`useChartTheme`).",
    "> Data is synthetic and seeded, so every run draws the same chart.",
    "> Generated from each example's `meta`; see gallery.manifest.json.",
    "",
  ];
  for (const section of manifestSections) {
    llms.push(`## ${section.title}`, "", section.summary, "");
    for (const example of section.examples) {
      llms.push(
        `- [${example.title}](${example.link}): ${example.summary} Route: ${example.route}. Chart: ${example.chartType}. APIs: ${example.apis.join(", ")}.`,
      );
    }
    llms.push("");
  }

  return {
    manifest: `${JSON.stringify(manifest, null, 2)}\n`,
    llms: `${llms.join("\n").trimEnd()}\n`,
  };
};

const { manifest, llms } = generate();
const check = process.argv.includes("--check");

if (check) {
  for (const [file, content] of [
    [manifestFile, manifest],
    [llmsFile, llms],
  ]) {
    const current = existsSync(file) ? readFileSync(file, "utf8") : "";
    if (current !== content) {
      fail(
        file,
        "is out of date; run `yarn workspace example gallery:manifest`",
      );
    }
  }
}

if (errors.length) {
  console.error(`Gallery manifest: ${errors.length} problem(s)`);
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}

if (!check) {
  writeFileSync(manifestFile, manifest);
  writeFileSync(llmsFile, llms);
}
const count = JSON.parse(manifest).sections.reduce(
  (sum, section) => sum + section.examples.length,
  0,
);
console.log(
  `Gallery manifest ${check ? "is current" : "written"}: ${count} example(s).`,
);
