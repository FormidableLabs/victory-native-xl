---
"victory-native": patch
---

Stop the Reanimated 4.6+ dev warning "Dependencies should only be used on the web" at chart mount. Charts with a `chartPressState`, a `transformState` or animated paths passed dependency arrays to `useDerivedValue` and `useAnimatedReaction`. They now pass none, so Reanimated tracks each worklet's closure. Behaviour is unchanged on every supported Reanimated version.
