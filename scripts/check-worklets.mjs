#!/usr/bin/env node
/**
 * Transform lib/src with the worklets Babel plugin and fail if a function
 * given to a gesture callback or to a Reanimated worklet API is still a
 * plain function after the transform.
 *
 * The plugin turns gesture callbacks into worklets only inside a chain that
 * starts at Gesture.X(). A split chain leaves them on the JS thread with no
 * error, and unit tests do not see it. It uses the Babel and
 * worklets plugin that the example app's Expo toolchain already installs.
 *
 * It checks only the function passed at each site, not the helpers that
 * function calls: a helper a worklet calls needs its own "worklet"
 * directive, and this check does not see one that is missing.
 *
 * Usage: node scripts/check-worklets.mjs [--verbose] [source dir]
 */
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "example", "package.json"));
const babel = require("@babel/core");
const worklets = require.resolve("react-native-worklets/plugin");
const presetExpoRequire = createRequire(
  require.resolve("babel-preset-expo/package.json"),
);
const typescript = presetExpoRequire.resolve("@babel/preset-typescript");

const args = process.argv.slice(2);
const verbose = args.includes("--verbose");
const srcDir = path.resolve(
  args.find((arg) => !arg.startsWith("--")) ?? path.join(root, "lib", "src"),
);

const GESTURE_CALLBACKS = new Set([
  "onBegin",
  "onStart",
  "onUpdate",
  "onChange",
  "onEnd",
  "onFinalize",
  "onTouchesDown",
  "onTouchesMove",
  "onTouchesUp",
  "onTouchesCancelled",
]);
// The arguments each Reanimated or Worklets API runs on the UI runtime, as
// the plugin's own table lists them.
const WORKLET_ARGUMENTS = {
  useFrameCallback: [0],
  useAnimatedStyle: [0],
  useAnimatedProps: [0],
  useDerivedValue: [0],
  useAnimatedReaction: [0, 1],
  withTiming: [2],
  withSpring: [2],
  withDecay: [1],
  withRepeat: [3],
  runOnUI: [0],
  executeOnUIRuntimeSync: [0],
  scheduleOnUI: [0],
  runOnUISync: [0],
  runOnUIAsync: [0],
  runOnRuntime: [1],
  runOnRuntimeSync: [1],
  runOnRuntimeAsync: [1],
  scheduleOnRuntime: [1],
};
const WORKLET_MODULES = new Set([
  "react-native-reanimated",
  "react-native-worklets",
]);

// Sites whose function this check cannot follow (a ref's member, a hook's
// return value), each read by hand and found to be a worklet. A new site
// fails until it is added here; an entry no site matches fails too.
const EXPECTED_UNRESOLVED = new Set([
  "cartesian/hooks/useCartesianPress.ts runOnUI latest.pressActions.selectAt",
  "cartesian/hooks/useCartesianViewport.ts runOnUI latest.dispatch",
  "cartesian/hooks/useCartesianViewport.ts runOnUI dispatchViewport",
  "shared/viewport/useChartViewport.ts runOnUI run",
  "polar/PolarChart.tsx runOnUI dispatchViewport",
  "polar/PolarChart.tsx runOnUI chartActionsRef.current.resetViewport",
  "shared/press/usePressMachine.ts runOnUI pressActionsRef.current.select",
  "shared/press/usePressMachine.ts runOnUI pressActionsRef.current.clearSelection",
]);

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
if (files.length === 0) {
  console.error(`No .ts or .tsx source files under ${srcDir}.`);
  process.exit(1);
}

const isFunction = (node) =>
  node.type === "ArrowFunctionExpression" ||
  node.type === "FunctionExpression" ||
  node.type === "FunctionDeclaration";
// The plugin replaces a worklet with a call to its factory function.
const isWorkletFactoryCall = (node) =>
  node.type === "CallExpression" && node.callee.type === "FunctionExpression";
const calleeName = (callee) => {
  if (callee.type === "Identifier") return callee.name;
  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier"
  ) {
    return callee.property.name;
  }
  return null;
};

const RANK = { worklet: 0, unknown: 1, plain: 2 };
const worst = (a, b) => (RANK[a] >= RANK[b] ? a : b);

/** "worklet", "plain", or "unknown" (a parameter, an import, a member). */
const classify = (argPath, depth = 0) => {
  const node = argPath.node;
  if (!node || depth > 8) return "unknown";
  if (isWorkletFactoryCall(node)) return "worklet";
  if (isFunction(node)) return "plain";
  if (node.type === "ConditionalExpression") {
    return worst(
      classify(argPath.get("consequent"), depth + 1),
      classify(argPath.get("alternate"), depth + 1),
    );
  }
  if (node.type === "CallExpression") {
    const name = calleeName(node.callee);
    if (name === "useCallback") {
      return classify(argPath.get("arguments.0"), depth + 1);
    }
    const factory = node.arguments[0];
    if (
      name === "useMemo" &&
      factory?.type === "ArrowFunctionExpression" &&
      factory.body.type !== "BlockStatement"
    ) {
      return classify(argPath.get("arguments.0.body"), depth + 1);
    }
    return "unknown";
  }
  if (node.type !== "Identifier") return "unknown";
  const binding = argPath.scope.getBinding(node.name);
  if (!binding || !binding.constant || binding.kind === "module") {
    return "unknown";
  }
  if (isFunction(binding.path.node)) return "plain";
  if (binding.path.node.type === "VariableDeclarator") {
    return classify(binding.path.get("init"), depth + 1);
  }
  return "unknown";
};

/** A stable name for an argument: `a.b.c` for identifiers and members. */
const describe = (node) => {
  if (node.type === "Identifier") return node.name;
  if (node.type === "ThisExpression") return "this";
  if (
    node.type === "MemberExpression" &&
    !node.computed &&
    node.property.type === "Identifier"
  ) {
    return `${describe(node.object)}.${node.property.name}`;
  }
  return node.type;
};

const checked = [];
const expected = [];
const unresolved = [];
const plain = [];
const seenExpected = new Set();
for (const file of files.sort()) {
  const relative = path.relative(process.cwd(), file);
  const key = path.relative(srcDir, file).split(path.sep).join("/");
  const { ast } = babel.transformSync(readFileSync(file, "utf8"), {
    filename: file,
    babelrc: false,
    configFile: false,
    ast: true,
    code: false,
    presets: [
      [typescript, { isTSX: file.endsWith(".tsx"), allExtensions: true }],
    ],
    plugins: [worklets],
  });

  // Local names of the worklet APIs: `import { runOnUI as run }` and
  // `import * as Reanimated` (or a default import) from their modules.
  const aliases = new Map();
  const namespaces = new Set();
  for (const statement of ast.program.body) {
    if (
      statement.type !== "ImportDeclaration" ||
      !WORKLET_MODULES.has(statement.source.value)
    ) {
      continue;
    }
    for (const specifier of statement.specifiers) {
      if (specifier.type === "ImportSpecifier") {
        const imported =
          specifier.imported.type === "Identifier"
            ? specifier.imported.name
            : specifier.imported.value;
        aliases.set(specifier.local.name, imported);
      } else {
        namespaces.add(specifier.local.name);
      }
    }
  }
  const workletApi = (callee) => {
    if (callee.type === "Identifier") {
      const name = aliases.get(callee.name) ?? callee.name;
      return Object.hasOwn(WORKLET_ARGUMENTS, name) ? name : null;
    }
    if (
      callee.type === "MemberExpression" &&
      callee.object.type === "Identifier" &&
      namespaces.has(callee.object.name) &&
      !callee.computed &&
      callee.property.type === "Identifier" &&
      Object.hasOwn(WORKLET_ARGUMENTS, callee.property.name)
    ) {
      return callee.property.name;
    }
    return null;
  };

  babel.traverse(ast, {
    CallExpression(callPath) {
      const { callee } = callPath.node;
      let name;
      let indexes;
      const api = workletApi(callee);
      if (api) {
        name = api;
        indexes = WORKLET_ARGUMENTS[api];
      } else if (
        callee.type === "MemberExpression" &&
        callee.property.type === "Identifier" &&
        GESTURE_CALLBACKS.has(callee.property.name)
      ) {
        name = `.${callee.property.name}`;
        indexes = [0];
      } else {
        return;
      }
      const line = (callee.property ?? callee).loc?.start.line ?? "?";
      for (const index of indexes) {
        if (index >= callPath.node.arguments.length) continue;
        const argPath = callPath.get(`arguments.${index}`);
        const site = `${relative}:${line} ${name} argument ${index}`;
        const kind = classify(argPath);
        if (kind === "worklet") checked.push(site);
        else if (kind === "plain") plain.push(site);
        else {
          const id = `${key} ${name} ${describe(argPath.node)}`;
          if (EXPECTED_UNRESOLVED.has(id)) {
            seenExpected.add(id);
            expected.push(site);
          } else {
            unresolved.push(`${site} (${id})`);
          }
        }
      }
    },
  });
}
const stale = [...EXPECTED_UNRESOLVED].filter((id) => !seenExpected.has(id));

if (verbose) {
  for (const site of checked) console.log(`worklet     ${site}`);
  for (const site of expected) console.log(`unresolved  ${site} (listed)`);
}
console.log(
  `${checked.length} worklet arguments, ${expected.length} listed as unresolvable, ${unresolved.length} unresolvable, ${plain.length} plain`,
);
let failed = false;
if (checked.length === 0) {
  failed = true;
  console.error(
    "\nNo site was found to be a worklet. Check that the worklets plugin and the gesture and worklet API names still match the source.",
  );
}
if (plain.length > 0) {
  failed = true;
  console.error(
    '\nThese functions stay on the JS thread. Keep the chain unbroken from Gesture.X(), or add a "worklet" directive. If the callee is not a gesture or worklet API, rename the method:',
  );
  for (const site of plain) console.error(`  ${site}`);
}
if (unresolved.length > 0) {
  failed = true;
  console.error(
    "\nThis check cannot see whether these functions are worklets. Pass a function from the same file, or read the function and add the site to EXPECTED_UNRESOLVED in scripts/check-worklets.mjs:",
  );
  for (const site of unresolved) console.error(`  ${site}`);
}
if (stale.length > 0) {
  failed = true;
  console.error(
    "\nThese EXPECTED_UNRESOLVED entries match no site; remove them:",
  );
  for (const id of stale) console.error(`  ${id}`);
}
if (failed) process.exit(1);
