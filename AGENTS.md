# Victory Native XL Agent Instructions

Victory Native XL is a high-performance React Native charting library powered by
React Native Skia, Reanimated, Gesture Handler, and D3. Treat it as a library
with a public API, not as an app: every change should preserve user trust in
types, rendering correctness, interaction behavior, and performance.

## Read First

- [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, the example app, the test
  layers, headless golden tests, the performance lab, and changesets.

## React Rules

- React Compiler runs only in the example app. Consumers never compile
  `victory-native`: Expo's Babel preset skips `node_modules`. Metro apps on
  iOS and Android load `lib/src` through the `react-native` export
  condition; Expo web loads `dist`. Code in `lib/src` must be correct and
  reasonably efficient without the compiler.
- In `lib/src`, memoize where identity matters, and nowhere else by default:

  - Shared values and other mutables. Never create them during render; use
    `useSharedValue` or another stable owner.
  - Reanimated/worklet and gesture boundaries.
  - Expensive Skia/D3 objects built from data.
  - Caches with semantic value, and third-party APIs that depend on identity.
  - Dependencies on user-supplied objects (for example `roundedCorners` or
    animation configs): compare by value, not by reference, because users
    often pass inline literals.

  Make the reason clear in code structure or review notes.

- Keep `lib/src` compiler-compatible so it can be compiled later without
  rewrites: follow the Rules of React and do not disable `react-hooks` lint
  rules to silence a dependency problem.
- In `example/`, React Compiler is enabled. Do not add `useMemo` or
  `useCallback` by default. A debug route that reproduces an identity bug a
  consumer would hit (for example an inline `data` array) needs a
  `"use no memo"` directive.
- React 19 supports `ref` as a regular prop. Do not use `forwardRef`.
- Preserve existing memoization when it is part of current behavior unless you
  have verified it is unnecessary and safe to remove.
- Gesture builders: the worklets Babel plugin turns gesture callbacks into
  worklets only inside a chain that starts at `Gesture.X()`. Keep each chain
  unbroken from `Gesture.X()` to its last callback, or give every callback
  its own `"worklet"` directive with a unit test that checks it (as
  `lib/src/shared/viewport/transformGestures.test.ts` does). A split chain
  silently moves the callbacks to the JS thread; `yarn check:worklets` finds it.

## Repo Map

- `lib/src/cartesian/`: Cartesian chart container, marks (`components/`),
  hooks, and contexts. Chart math lives in `cartesian/utils/<topic>/`
  (`axis`, `bars`, `data`, `marks`, `press`, `scales`).
- `lib/src/polar/` and `lib/src/pie/`: polar chart provider, pie layout, slice
  paths, and labels.
- `lib/src/shared/`: code both chart families use: layout and rendering
  wrappers (including `explicitSize` and `headless`), `animation/`, `press/`,
  and `viewport/` (pan, zoom, and transform gestures).
- `lib/src/utils/`: reusable math, path, tick, text, and transform utilities.
- `lib/test/`: shared fixtures, sequence tests, benchmarks, and the Skia
  headless golden PNG tests in `lib/test/headless/`.
- `lib/type-tests/`: compile-time API contract tests.
- `example/app/`: Expo example app. Routes whose names end in `-debug` are
  narrow fixtures; `example/app/gallery/` holds the Gallery examples.
- `website/docs/`: user-facing documentation; `website/examples/` holds its
  live examples.

## Engineering Defaults

- Keep chart math in pure utilities where possible, with focused unit tests.
- Treat `null` and `undefined` values, zero, negative values, duplicate x
  values, empty data, a single point, and changing data as normal cases.
- Keep chart containers responsible for data transforms, scales, bounds,
  context, layout mode, and gestures. Keep mark components responsible for
  drawing.
- Prefer compositional APIs: chart containers compute reusable render args;
  marks and hooks consume them.
- Preserve backward compatibility unless the work is explicitly a breaking
  change. If replacing an API, keep the old path working, document the
  deprecation, and add tests for both during the transition.
- Treat TypeScript types as part of the public API. Add or update type tests for
  API shape changes.
- Do not add dependencies casually. This library is often shipped inside mobile
  apps, so dependency size, native compatibility, and maintenance matter.
- Do not make performance claims without measurement. Use "measure, change,
  re-measure", with the performance lab in `CONTRIBUTING.md`.
- When studying other charting libraries, verify their current APIs first.
  Learn from their semantics and edge cases; do not copy implementation code.
- Add a changeset (`yarn changeset`) when a change affects package users.

## Testing Commands

Use Node from `.node-version` and Yarn 4 via Corepack.

```sh
yarn lint
yarn typecheck
yarn workspace victory-native test
yarn workspace victory-native test:headless
yarn check:code
```

Choose the smallest useful command while iterating, then run broader checks
before handing off when the change touches shared behavior or public API.

## Verification Expectations

- Pure math/data changes: unit tests under `lib/src/**/*.test.ts`.
- Type/API changes: `lib/type-tests/` plus `yarn typecheck`.
- Visual rendering changes: prefer focused path/unit tests and example-app
  verification. Use headless goldens only for intentional headless or
  deterministic rendering fixtures, and do not treat them as the default
  substitute for normal native app verification. Never update goldens to make
  a failing test pass.
- Gesture/interaction changes: unit-test pure helpers, then verify in the
  example app or a debug route.
- Docs/examples changes: keep snippets aligned with exported APIs and current
  recommended props.

## Example App Verification

- Verify UI, rendering, and gesture changes in the example app on an iOS
  simulator and an Android emulator. Check Expo web too when the change can
  affect it.
- Open a route with a deep link (for example `foobar:///perf-lab`). Check
  chart output in screenshots: Skia pixels are not in the accessibility tree.
- Label each screenshot with the platform it came from. If you cannot run a
  platform, name it and say why.
- Do not commit screenshots or other generated visual artifacts.

## Victory Web Relationship

- Treat the original Victory web project as a major source of chart coverage,
  option semantics, and user expectations.
- Aim for thoughtful feature parity where it makes sense: chart families,
  compositional ideas, and common customization needs should be considered.
- Do not clone Victory web APIs blindly. Prefer better modern shapes when React
  Native, Skia, Reanimated, or current TypeScript patterns give us a clearer
  design.
- Do not limit research or implementation inspiration to Victory. Learn from
  open source charting libraries, native platform chart frameworks, Apple and
  Android chart patterns, design tools, and data-visualization systems when
  they point to better user experience or architecture.

## Git Hygiene

- Do not commit, stage, push, or open a PR unless the user asks.
- Do not revert user changes. Work with the existing tree.
- Avoid generated artifacts in commits. In particular, do not add Expo/iOS build
  output, `dist`, or headless `*.diff.png` files.
