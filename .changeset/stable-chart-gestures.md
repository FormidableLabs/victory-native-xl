---
"victory-native": patch
---

`CartesianChart` and `PolarChart` keep the same press, transform and hover gesture objects across renders while their inputs are equal. Inline `chartPressConfig`, `transformConfig` and `gestureHandlerConfig` objects are compared by value. The gestures and refs in `chartPressConfig.pan.simultaneousWithExternalGesture` are compared by identity, so switching to another ref links the new one. A parent re-render then no longer sends new gesture callbacks to the UI thread or the gesture config to native. A config object changed in place, rather than replaced, is not seen until another input changes.
