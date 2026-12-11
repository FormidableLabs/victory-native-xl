/**
 * Runs React Native code (react-native-web, Reanimated, Worklets, Gesture
 * Handler, Skia) and the victory-native source inside Docusaurus.
 *
 * Modelled on the Docusaurus plugin in Software Mansion's
 * react-native-reanimated docs (docs/docs-reanimated/docusaurus.config.js),
 * used under the MIT License:
 *
 * Copyright (c) 2016 Software Mansion <swmansion.com>
 *
 * Permission is hereby granted, free of charge, to any person obtaining a
 * copy of this software and associated documentation files (the
 * "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the
 * following conditions:
 *
 * The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
 * OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN
 * NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
 * USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
const path = require("path");
const webpack = require("webpack");

const siteDir = path.resolve(__dirname, "..");
const libSrc = path.resolve(siteDir, "../lib/src");
const galleryDir = path.resolve(siteDir, "../example/app/gallery");
const siteModules = path.resolve(siteDir, "node_modules");
const assetRegistry = path.join(
  siteModules,
  "react-native-web/dist/modules/AssetRegistry",
);
// The CanvasKit binary must match the glue Skia imports: take it from the
// copy Skia resolves.
const canvasKit = path.dirname(
  require.resolve("canvaskit-wasm/package.json", {
    paths: [path.join(siteModules, "react-native-skia")],
  }),
);

// React Native packages that ship code webpack or the browser cannot run
// as is (Flow types, JSX, `worklet` directives).
const transpiledPackages = [
  "react-native-reanimated",
  "react-native-worklets",
  "react-native-gesture-handler",
  "react-native-skia",
];
const transpiledPackagesPattern = new RegExp(
  `node_modules[\\\\/](${transpiledPackages
    .map((name) => name.replace("/", "[\\\\/]"))
    .join("|")})[\\\\/]`,
);

const singletonPackages = [
  "react",
  "react-dom",
  "react-native-web",
  "react-native-reanimated",
  "react-native-worklets",
  "react-native-gesture-handler",
  "react-native-skia",
  "d3-scale",
  "d3-shape",
  "d3-zoom",
];

// Chunks named `live-*`: the LiveExample preview and editor, and each
// example (see live-example-loader.js).
const isLiveChunk = (chunk) =>
  typeof chunk.name === "string" && chunk.name.startsWith("live-");

/** @type {import('@docusaurus/types').PluginModule} */
module.exports = function reactNativeWebPlugin() {
  return {
    name: "victory-native-docs-react-native-web",
    configureWebpack(_config, isServer, utils) {
      return {
        mergeStrategy: {
          "resolve.extensions": "prepend",
        },
        // Docusaurus puts modules that half the pages use into one `common`
        // chunk that every page loads. Most pages have a live example, so
        // React Native Web, Reanimated and Skia went there too. Keep the
        // live chunks out of `common` and share their modules in
        // `live-runtime`, which only pages with an example load.
        optimization: isServer
          ? {}
          : {
              splitChunks: {
                cacheGroups: {
                  common: {
                    chunks: (chunk) => !isLiveChunk(chunk),
                  },
                  liveRuntime: {
                    name: "live-runtime",
                    chunks: isLiveChunk,
                    minChunks: 2,
                    priority: 45,
                    reuseExistingChunk: true,
                  },
                },
              },
            },
        plugins: [
          new webpack.NormalModuleReplacementPlugin(
            /react-native-web[\\/]dist[\\/]exports[\\/]Appearance[\\/]index\.js$/,
            path.resolve(siteDir, "src/react-native-web/Appearance.js"),
          ),
          // Gallery examples on the docs site get the docs version of their
          // screen frame (see src/react-native-web/GalleryScreen.tsx).
          new webpack.NormalModuleReplacementPlugin(
            /\/components\/gallery\/GalleryScreen$/,
            (resource) => {
              if (resource.context?.startsWith(galleryDir)) {
                resource.request = path.resolve(
                  siteDir,
                  "src/react-native-web/GalleryScreen.tsx",
                );
              }
            },
          ),
          new webpack.DefinePlugin({
            ...(isServer ? {} : { process: { env: {} } }),
            __DEV__: "false",
          }),
        ],
        module: {
          rules: [
            {
              // CanvasKit's binary: emitted with a content hash; importing it
              // gives its URL.
              test: /canvaskit\.wasm$/,
              type: "asset/resource",
            },
            {
              // `?live` gives an example's source text and a lazy loader;
              // `?raw` gives the source text only; `?lazy` gives the loader
              // only.
              resourceQuery: /^\?(live|raw|lazy)$/,
              use: [
                { loader: path.resolve(__dirname, "live-example-loader.js") },
              ],
            },
            {
              test: /\.[cm]?jsx?$/,
              include: transpiledPackagesPattern,
              resourceQuery: { not: [/raw|live|lazy/] },
              // Docusaurus's Babel loader with babel.config.js, so the
              // worklets plugin also runs on these packages' worklets.
              use: utils.getJSLoader({
                isServer,
                babelOptions: path.join(siteDir, "babel.config.js"),
              }),
            },
            {
              test: /\.m?js$/,
              resolve: { fullySpecified: false },
            },
            {
              test: /react-native-(worklets|reanimated)[\\/]lib[\\/]module[\\/].*\.js$/,
              type: "javascript/auto",
            },
          ],
        },
        resolve: {
          alias: {
            "react-native$": "react-native-web",
            // Skia's web asset lookup asks for React Native's registry.
            "react-native/asset-registry$": assetRegistry,
            "react-native/Libraries/Image/AssetRegistry$": assetRegistry,
            // Gesture Handler requires two Reanimated internals by their
            // source path; use the built copies, not a second module graph.
            // The Gallery's screen frame sets the app's header title; the
            // docs page has its own.
            "expo-router$": path.resolve(
              siteDir,
              "src/react-native-web/expo-router.tsx",
            ),
            "react-native-reanimated/src": path.join(
              siteModules,
              "react-native-reanimated/lib/module",
            ),
            "victory-native$": path.resolve(libSrc, "index.ts"),
            "canvaskit-wasm/bin/full/canvaskit.wasm$": path.join(
              canvasKit,
              "bin/full/canvaskit.wasm",
            ),
            // ../lib/src must use the website's copy of each runtime
            // package, also when a root install exists (CI): two Reacts or
            // two Reanimateds break hooks and shared values.
            ...Object.fromEntries(
              singletonPackages.map((name) => [
                name,
                path.join(siteModules, name),
              ]),
            ),
          },
          extensions: [".web.tsx", ".web.ts", ".web.js"],
          modules: ["node_modules", siteModules],
          // CanvasKit's Emscripten glue mentions Node built-ins it does not
          // use in a browser.
          fallback: isServer ? {} : { fs: false, path: false },
        },
      };
    },
  };
};
