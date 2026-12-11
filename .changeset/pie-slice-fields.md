---
"victory-native": patch
---

`Pie.Chart` gives every slice a string `label`. A number label, which `labelKey` allows, is now drawn as its text and centred like any other label, and `slice.label` is a string. Before, the number reached the text measuring as a number: on the web it measured 0 wide, so the label sat off centre. `slice.value` is the number the layout uses: a `null` value reads 0, as the layout and the polar press already read it. With untyped data, a label that is not a string or a number reads as its text, and a colour that is not a Skia colour draws black.
