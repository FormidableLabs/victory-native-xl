---
"victory-native": patch
---

Keep category axis labels in phase under pan and zoom on a static `viewport`. After a pan by a whole number of bands, a categorical `XAxis` with `enableRescaling` no longer shifts its labels to the next category (`d f h` stays on `d f h j …` rather than `e g i`), matching the horizontal chart's category axis. A zoom that changes the visible span by more than 10% re-spaces the labels for the new density, still in phase with the first label of the `viewport` window, on both axes. After a zoom that pans past every category, either category axis (the `XAxis`, or the horizontal chart's category y axis) keeps its tick marks, label space and title where the layout reserved them.
