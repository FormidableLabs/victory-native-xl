import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// The worklets Babel plugin captures the values a worklet's closure names
// when the worklet is created. A worklet created at module load that names
// a top-level `const` declared further down captures `undefined`, and fails
// only on the UI thread ("undefined is not a function"); unit tests run the
// plain function and pass. This guard reads every source file and reports
// such references.

const SRC = join(__dirname, "..");

const listSources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listSources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });

const isWorklet = (node: ts.Node) => {
  if (
    !ts.isArrowFunction(node) &&
    !ts.isFunctionExpression(node) &&
    !ts.isFunctionDeclaration(node)
  ) {
    return false;
  }
  const first = node.body && ts.isBlock(node.body) && node.body.statements[0];
  return (
    !!first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === "worklet"
  );
};

const isFunction = (node: ts.Node) =>
  ts.isArrowFunction(node) ||
  ts.isFunctionExpression(node) ||
  ts.isFunctionDeclaration(node) ||
  ts.isMethodDeclaration(node);

/** Late `const` references from worklets created when the module loads. */
export const findLateWorkletReferences = (source: ts.SourceFile) => {
  // Top-level consts and the statement that declares each.
  const declaredAt = new Map<string, number>();
  source.statements.forEach((statement, index) => {
    if (
      ts.isVariableStatement(statement) &&
      statement.declarationList.flags & ts.NodeFlags.Const
    ) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          declaredAt.set(declaration.name.text, index);
        }
      }
    }
  });

  const found: string[] = [];
  source.statements.forEach((statement, index) => {
    // Worklets reached without entering a plain function are created at load.
    const visit = (node: ts.Node) => {
      if (isWorklet(node)) {
        const scan = (inner: ts.Node) => {
          if (ts.isIdentifier(inner)) {
            const at = declaredAt.get(inner.text);
            const parent = inner.parent;
            const isProperty =
              (ts.isPropertyAccessExpression(parent) &&
                parent.name === inner) ||
              (ts.isPropertyAssignment(parent) && parent.name === inner);
            if (at !== undefined && at > index && !isProperty) {
              const { line } = source.getLineAndCharacterOfPosition(
                inner.getStart(source),
              );
              found.push(`${inner.text} (line ${line + 1})`);
            }
          }
          ts.forEachChild(inner, scan);
        };
        scan(node);
        return;
      }
      if (isFunction(node)) return;
      ts.forEachChild(node, visit);
    };
    visit(statement);
  });
  return found;
};

const parse = (text: string) =>
  ts.createSourceFile("file.ts", text, ts.ScriptTarget.Latest, true);

describe("worklet closure order", () => {
  it("finds a late const named by a worklet created at load", () => {
    const late = parse(`
      export const context = () => {
        "worklet";
        return { hit: () => { "worklet"; return hitTest(1); } };
      };
      export const hitTest = (x: number) => { "worklet"; return x; };
    `);
    expect(findLateWorkletReferences(late)).toEqual(["hitTest (line 4)"]);

    const early = parse(`
      const hitTest = (x: number) => { "worklet"; return x; };
      export const context = () => { "worklet"; return hitTest(1); };
      export const factory = () => () => { "worklet"; return later; };
      const later = 1;
    `);
    expect(findLateWorkletReferences(early)).toEqual([]);
  });

  it("no worklet in lib/src names a const declared later in its module", () => {
    const problems = listSources(SRC).flatMap((path) =>
      findLateWorkletReferences(parse(readFileSync(path, "utf8"))).map(
        (reference) => `${relative(SRC, path)}: ${reference}`,
      ),
    );
    expect(problems).toEqual([]);
  });
});
