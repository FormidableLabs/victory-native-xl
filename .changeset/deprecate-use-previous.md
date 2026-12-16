---
"victory-native": patch
---

Deprecate `usePrevious`. The library no longer uses it, it reads a ref during render (against the Rules of React, so React Compiler skips it), and it will be removed in v46. If you need it, copy the hook into your app as it is, or keep the previous value in state and update it during render when the value changes (React's "storing information from previous renders" pattern).
