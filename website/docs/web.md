# Web

Victory Native XL targets iOS and Android, and that is where it is tested. Charts also render on the web through React Native Web and Skia's web build, CanvasKit, but web support is best effort: the test suites do not cover web, and some web problems may stay open longer than native ones.

## Load CanvasKit before charts mount

On the web, `react-native-skia` draws with CanvasKit, a WebAssembly build of Skia. CanvasKit must load before any chart mounts. One way is to load it in your web entry file, then render the app:

```tsx
// index.web.tsx
import { LoadSkiaWeb } from "react-native-skia/lib/module/web";

LoadSkiaWeb().then(async () => {
  // render your app here
});
```

`LoadSkiaWeb` takes a `locateFile` option to load the `.wasm` file from your own server or a CDN. See the [Skia web docs](https://wcandillon.github.io/react-native-skia/v2/docs/getting-started/web/) for this and other ways to load it, such as `WithSkiaWeb` for one screen.

## Which build your bundler loads

- Metro on iOS and Android loads the TypeScript source through the `react-native` export condition.
- On the web, Expo web and other web bundlers, such as webpack and Vite, load `dist`. `dist` uses the automatic JSX runtime, so it needs no JSX transform. A Metro config that sets the `react-native` condition on the web too, as bare `@react-native/metro-config` does, loads the TypeScript source instead.

## Add the worklets Babel plugin

Charts need the `react-native-worklets/plugin` Babel plugin on the web, as on native, and it must also transform `victory-native` in `node_modules`. Reanimated learns which shared values a derived value or an animated reaction reads from data that this plugin adds. Without it, the library's derived values and reactions run once and never update, so presses, pan and zoom, and animated paths stop updating.

- **Expo web:** `babel-preset-expo` adds the plugin when `react-native-worklets` is installed, so there is nothing to change.
- **webpack, Vite and other web bundlers:** add `react-native-worklets/plugin` last in the plugins of the Babel step, and make that step transform `node_modules/victory-native` too.

## Pointer input

- **Hover:** on the web, a mouse or trackpad pointer drives the first press state of a chart with a press state. It is on when the browser's primary pointer can hover, so phone browsers keep it off. Set `chartPressConfig.hover: false` to turn it off. See [Hover](./cartesian/chart-gestures.mdx#hover).
- **Browser defaults:** `gestureHandlerConfig` passes `userSelect`, `enableContextMenu` and `touchAction` to Gesture Handler's `GestureDetector`. Use them to stop text selection, the context menu or page scrolling during chart gestures. See [`gestureHandlerConfig`](./cartesian/cartesian-chart.md#gesturehandlerconfig).

## `Date` x values

A `Date` x value is stored as epoch milliseconds in press state and in each point's `xValue`, on the web as on native. Before v45 these held a `Date` on the web. Use `new Date(value)` to read it back.

## A working webpack setup: this site

The live charts on this site run on the web with webpack, React Native Web and CanvasKit. Its setup is a small reference for other webpack apps:

- [`website/babel.config.js`](https://github.com/FormidableLabs/victory-native-xl/blob/main/website/babel.config.js) adds the worklets Babel plugin.
- [`website/plugins/react-native-web.js`](https://github.com/FormidableLabs/victory-native-xl/blob/main/website/plugins/react-native-web.js) maps `react-native` to `react-native-web`, runs Babel on the React Native packages in `node_modules`, and emits `canvaskit.wasm` as a hashed asset.
- [`website/src/components/LiveExample/skia.ts`](https://github.com/FormidableLabs/victory-native-xl/blob/main/website/src/components/LiveExample/skia.ts) loads CanvasKit once, before the first chart mounts.

## Reporting a web problem

Say that the problem is on the web, and give your browser, bundler, and the versions of `react-native-web` and `react-native-skia`. A small repro helps most.
