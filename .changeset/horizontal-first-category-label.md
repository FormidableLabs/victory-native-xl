---
"victory-native": patch
---

Horizontal charts now show a built-in category label while its category is inside the plot, and keep the label inside the plot at the top and bottom edges, as x axis labels do. If that brings an edge label within 4 px of the next label, it is hidden. Before, a label on or near the top edge was hidden, such as the first category in point layout (the default) without `domainPadding.top`. A label on the bottom edge hung half below the plot, or was hidden when it had two or more lines. The same rules apply while the chart pans and zooms. Labels from a `labelRenderer` are unchanged.
