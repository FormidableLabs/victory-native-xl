---
"victory-native": patch
---

Stack y axes that share a side. With two or more `yAxis` entries on the same side, the chart already reserved room for each, but drew every axis's labels and title next to the plot, so they overlapped and the outer space stayed empty. Now the first axis on a side sits next to the plot and each further one sits beyond it. Grid lines still span the plot. Horizontal charts' category axes stack the same way.
