---
"victory-native": patch
---

Emit `dist` with the automatic JSX runtime instead of raw JSX, so bundlers and tools that load `dist` without a JSX transform (webpack, Vite, Node) can parse it. Metro apps are unaffected: on iOS and Android they load `src`, and on the web Metro transforms `dist` with the app's Babel config.
