---
"victory-native": minor
---

`Pie.Chart` takes `cornerRadius` (pixels, default 0) to round every slice corner. Each corner is clamped to half the ring's thickness and, on a slice narrower than a half circle, to what the slice's angle allows, so narrow slices stay valid shapes. A pie (no `innerRadius`) rounds only its outer corners, a full ring or disc has no corners, and corners combine with `padAngle`. `PieSliceData` gains an optional `cornerRadius`. Charts without `cornerRadius` draw exactly as before.
