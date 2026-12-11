---
"victory-native": major
---

Raise the peer dependency floors to `react-native >=0.86`, `react-native-reanimated >=4.5.0 <5.0.0`, `react-native-worklets >=0.10.0` and `react-native-gesture-handler >=2.32.0 <4.0.0`. These are the versions in Expo SDK 57, so an Expo app needs SDK 57 or newer. Older Gesture Handler 2.x and Worklets 0.7–0.8 cannot install with current React Native, and nothing below these floors was tested with v45. React, `react-native-skia` and the runtime dependencies do not change. **Migration:** upgrade React Native (or the Expo SDK) first, as its own change, then upgrade victory-native; or stay on 44.x.
