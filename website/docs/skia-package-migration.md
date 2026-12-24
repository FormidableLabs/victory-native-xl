# Skia package migration

Victory Native uses **`react-native-skia`**, which replaces `@shopify/react-native-skia`. The chart components, hooks, and render arguments keep their existing APIs. Skia 2.x (2.15.5 or later) and Skia 3 are both supported.

## Supported dependencies

| Dependency                     | Requirement                                                     |
| ------------------------------ | --------------------------------------------------------------- |
| React                          | 19 or later                                                     |
| React Native                   | 0.86 or later, with the New Architecture (Expo SDK 57 or newer) |
| `react-native-skia`            | 2.15.5 or later in the 2.x series, or 3.x                       |
| `react-native-reanimated`      | 4.5.0 or later in the 4.x series                                |
| `react-native-worklets`        | 0.10 or later, compatible with your Reanimated version          |
| `react-native-gesture-handler` | 2.32 or later, or 3.x                                           |

These are minimum peer requirements, not a guarantee that every combination works. Use the [Reanimated compatibility table](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) to choose Reanimated and Worklets versions compatible with your React Native version. Reanimated 4 requires the New Architecture. If you need Reanimated 3 or the old architecture, stay on the previous Victory Native major and its scoped Skia dependency. The table gives the floors of victory-native 45; victory-native 44.x uses the same Skia package with lower floors (React Native 0.79, Reanimated 4.1.7, Worklets 0.7 and Gesture Handler 2.0).

## Skia 2 or Skia 3

Skia 3 draws with Graphite, on Metal on iOS and on Vulkan on Android, and draws off the UI thread. Your charts need no change to move from Skia 2 to Skia 3, but your app does:

- Android needs `minSdkVersion` 26 and a device with Vulkan 1.1. Stay on Skia 2 if your app supports older versions or devices.
- Expo Go and Android TV only work with Skia 2.
- Some Skia APIs that your own code may call have changed. For example, `makeImageSnapshotAsync()` is removed, and `encodeToBase64()` and `encodeToBytes()` return promises.

The [Skia 3 migration guide](https://wcandillon.github.io/react-native-skia/docs/getting-started/migration/) lists every change.

## 1. Replace the package

```sh
yarn remove @shopify/react-native-skia
yarn add "react-native-skia@^2.15.5 || ^3" react-native-reanimated@^4.5.0 react-native-worklets "react-native-gesture-handler@^2.32.0 || ^3"
yarn add victory-native@latest
```

This installs Skia 3. To stay on Skia 2, use `react-native-skia@^2.15.5` instead. Never install scoped and unscoped Skia together; both contain the same native module. Check that other libraries in your app have also migrated before removing scoped Skia.

## 2. Update imports and test configuration

```diff
-import { Circle, useFont, type SkFont } from "@shopify/react-native-skia";
+import { Circle, useFont, type SkFont } from "react-native-skia";
```

Update all references, including type imports, Jest/Vitest mocks, aliases, Jest environment/setup paths, and web or headless deep imports:

```diff
-import { LoadSkiaWeb } from "@shopify/react-native-skia/lib/module/web";
+import { LoadSkiaWeb } from "react-native-skia/lib/module/web";
```

Keep your existing CanvasKit initialization and use the CanvasKit version required by the installed Skia package. See the web documentation of [Skia 3](https://wcandillon.github.io/react-native-skia/docs/getting-started/web/) or [Skia 2](https://wcandillon.github.io/react-native-skia/v2/docs/getting-started/web/).

## 3. Configure Reanimated 4

For bare React Native, replace `react-native-reanimated/plugin` with `react-native-worklets/plugin` and keep it last:

```js
module.exports = {
  presets: ["module:@react-native/babel-preset"],
  plugins: ["react-native-worklets/plugin"],
};
```

Expo projects using `babel-preset-expo` have the Worklets plugin configured automatically. Remove any explicit old Reanimated plugin entry. Follow the [Reanimated 4 migration guide](https://docs.swmansion.com/react-native-reanimated/docs/guides/migration-from-3.x/) for other app-specific changes.

## 4. Rebuild and verify

Run `pod install` in your iOS project, then rebuild iOS and Android so the app includes the renamed native dependency. Restart Metro with its cache cleared. Expo projects should rebuild their native development build; Expo Go only works when its bundled native versions match your installed dependencies.

Check charts with fonts, gradients, animations, press/scrub state, pan/zoom, and chart snapshots. For web, verify CanvasKit loads before mounting charts. For headless rendering, update the package paths in your host setup and run your image-generation checks.

If you see duplicate native-module or autolinking errors, inspect your dependency tree for remaining `@shopify/react-native-skia` dependencies. Resolve those dependencies rather than installing both package names.
