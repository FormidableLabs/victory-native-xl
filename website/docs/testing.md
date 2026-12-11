# Testing

Victory Native draws with Skia and runs gestures and animations through Reanimated, Worklets and Gesture Handler. None of these run in plain Node, so a test that renders a chart needs either mocks for them or a test environment that loads Skia's web build, CanvasKit.

Two habits keep chart tests small:

- Keep your own chart math (data shaping, formatters, domains) in plain functions and test those without rendering.
- Render a chart only when you need to check what it draws, and give it an `explicitSize` so it does not wait for layout. With `headless` as well, it renders without a `View` or gestures; see [Headless rendering](./headless-rendering.md).

## What the package needs from a test runner

- `victory-native` resolves to its TypeScript source under the `react-native` export condition, and to `dist` (CommonJS) under `import` or `require`. A resolver that matches none of these gets the source. Your test runner must transform the source if it uses that condition.
- Its `d3-scale` dependency, and its own `d3-*` and `internmap` dependencies, have ES module entry points. A CommonJS test runner must transform them too.
- Skia, Reanimated, Worklets and Gesture Handler must be mocked, or loaded with their test setups.

## Jest

Follow each peer library's own test setup, then let Jest transform `victory-native` and the d3 packages (#294). For example, with the React Native or `jest-expo` preset:

```js
// jest.config.js
module.exports = {
  preset: "@react-native/jest-preset", // "react-native" on older versions, or "jest-expo"
  testEnvironment: "react-native-skia/jestEnv.js",
  // keep the preset's export conditions, which the Skia environment replaces
  testEnvironmentOptions: {
    customExportConditions: ["require", "react-native"],
  },
  setupFiles: [
    "react-native-skia/jestSetup.js",
    "react-native-gesture-handler/jestSetup.js",
  ],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"], // calls Reanimated's setUpTests()
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native|react-native-skia|react-native-reanimated|react-native-worklets|react-native-gesture-handler|victory-native|d3-.*|internmap)/)",
  ],
};
```

- **Skia:** `react-native-skia/jestEnv.js` loads CanvasKit into the test environment, and `react-native-skia/jestSetup.js` mocks the native module with it. The environment needs `jest-environment-node` and `canvaskit-wasm`. See the [Skia docs](https://wcandillon.github.io/react-native-skia/v2/).
- **Reanimated:** call `require("react-native-reanimated").setUpTests()` in a setup file, such as `jest.setup.js` above. See the [Reanimated testing guide](https://docs.swmansion.com/react-native-reanimated/docs/guides/testing/).
- **Gesture Handler:** `react-native-gesture-handler/jestSetup.js` mocks its native module. See the [Gesture Handler testing guide](https://docs.swmansion.com/react-native-gesture-handler/docs/guides/testing/).

The exact pattern and setup file names depend on your preset and versions; the peer libraries' guides are the reference. This repository does not run Jest, so treat the config above as a starting point.

## Vitest

This repository tests itself with Vitest in the Node environment. Its setup is a working example of both approaches:

- **Logic tests** mock only what a module imports. A hook that builds Skia paths, for example, mocks `react-native-skia` with `vi.mock` and returns plain objects from `Skia.PathBuilder.Make()`.
- **Rendering tests** alias `react-native`, `react-native-reanimated` and `react-native-gesture-handler` to small stubs, load the real Skia through CanvasKit with `LoadSkiaWeb` in a setup file (behind a thin `react-native-skia` shim), and render charts with `headless` and `explicitSize` to an offscreen surface. The stubs make `useSharedValue` a plain object with a `value`, run worklets as plain functions, and give gestures no-op builders.

See [`lib/vitest.headless.config.ts`](https://github.com/FormidableLabs/victory-native-xl/blob/main/lib/vitest.headless.config.ts) and [`lib/test/headless`](https://github.com/FormidableLabs/victory-native-xl/tree/main/lib/test/headless) for the config, the stubs and the setup file.

These stubs do not run gestures or animations. Check press, pan and zoom behavior in an app on a device or simulator.
