# Migrating to v45

v45 is a major release. Most charts keep working without code changes. You need to act if you:

- read press values (`state.x.value`, `state.y[key].value`) after the chart's data changes ([Press values reset](#press-values-reset-to-their-initial-values-when-data-changes));
- set `domainPadding` ([`domainPadding` is exact pixels](#domainpadding-is-exact-pixels));
- pass a y domain that is not round, such as `domain={{ y: [3, 97] }}` ([A y domain you give is used exactly](#a-y-domain-you-give-is-used-exactly));
- rescale the values of bars on a later y axis because 44.x started those bars at the first axis's 0 ([Bars on a later y axis start at that axis's 0](#bars-on-a-later-y-axis-start-at-that-axiss-0));
- annotate chart scales as d3 types, or call `tickFormat` or `nice` on them ([Scales are typed as `ChartScale`](#scales-are-typed-as-chartscale));
- build a `ChartTransformState` or `ChartPressState` by hand, read `origin` or `offset`, or animate `state.matrix` with `withTiming` or `withSpring` ([New required fields](#new-required-fields-on-transform-and-press-states));
- name a press state's type as `ChartPressState<typeof INIT>` for an init written `as const`, or in a function generic over the x type ([`useChartPressState` widens a literal x](#usechartpressstate-widens-a-literal-x));
- read an array from a `ChartPressPanConfig` (an offset range or `simultaneousWithExternalGesture`) and pass it where a mutable array is required ([Chart inputs are typed readonly](#chart-inputs-are-typed-readonly));
- change an axis font in place with a setter other than `setSize`, such as `setTypeface` ([Axes and layout](#axes-and-layout));
- call `handleTouch` to show a tooltip from code ([`handleTouch` is now `selectAt`, and it selects](#handletouch-is-now-selectat-and-it-selects));
- read `yIndex` from a press state that tracks only some y keys, or lists them in another order than `yKeys` ([`yIndex` counts every key in `yKeys`](#yindex-counts-every-key-in-ykeys));
- read `useCartesianTransformContext()` or `onScaleChange` during pan and zoom ([Transform updates follow the ticks](#the-transform-context-and-onscalechange-follow-the-ticks));
- pass numeric x (or x on a time scale) out of order and use an index from the chart ([Indexes count in your `data` order](#indexes-count-in-your-data-order));
- render `CartesianAxis` yourself ([`CartesianAxis` is removed](#cartesianaxis-is-removed));
- pass children to `StackedArea`, `StackedBar` or `HorizontalStackedBar` ([Stacked marks take no children](#stacked-marks-take-no-children));
- read `state.matrix` in a chart other than the first on a shared `transformState` ([Synced charts align per plot](#synced-charts-align-per-plot));
- call `Date` methods on press `x.value` or `points[].xValue` ([`Date` x values](#date-x-values)).

Before you upgrade, your app needs React Native 0.86 or later with Reanimated 4.5+, Worklets 0.10+ and Gesture Handler 2.32+ or 3. In Expo, that is SDK 57 or newer ([Peer dependency floors are raised](#peer-dependency-floors-are-raised)).

Coming from 43.x? 44.0.0 has one breaking change: a component inside a chart that reads one of your own React contexts needs that context in the chart's `contexts` prop. See the 44.0.0 release notes. In everything else on this page, 43.x behaves like 44.x.

## Upgrade with a coding agent

Copy this prompt into your coding agent (Claude Code, Cursor, Copilot and others) at the root of your app. The agent makes the code changes v45 needs. For the changes to how a chart looks or behaves that apps most often notice, it shows you where and asks whether to keep the v45 result or restore the 44.x one. [Breaking changes](#breaking-changes) and [Behaviour changes on released charts](#behaviour-changes-on-released-charts) list them all.

```text
Upgrade this project from victory-native 43.x or 44.x to 45.x.

Full guide: https://commerce.nearform.com/open-source/victory-native/docs/migrating-to-v45
Read it if you can. If you cannot, the steps below are enough.

Rules:
- Change only code that uses victory-native, plus the install and the
  patches in Step 1.
- Part A: make these code changes.
- Part B: these are v45 changes to how charts look or behave. The new
  behaviour is the intended one, so the default is to keep it. For each
  item you find, show the developer the file:line and what will look or
  act different. Ask whether to keep v45's behaviour or restore the 44.x
  result, and apply the fix given for that item only if they choose to
  restore.
- After the changes, run the TypeScript check and the tests, and fix what
  v45 broke. Tests that mock victory-native or Skia stay green when the
  upgrade is broken, so they are not proof. Also run any image or
  snapshot tests, and copy the old reference images before you update
  them, so the developer can compare old and new.
- End with a short report: files changed, and the Part B items found with
  what the developer chose.

Step 1. Check the peers. v45 needs react-native >= 0.86,
react-native-reanimated >= 4.5.0, react-native-worklets >= 0.10.0 and
react-native-gesture-handler >= 2.32.0 (or 3.x). These are the versions
in Expo SDK 57, so an Expo app needs SDK 57 or newer. If the project is
older, stop and tell the developer: upgrade React Native (or the Expo
SDK) first, as its own change. Then find local patches of victory-native
(a `patches/` folder, a Yarn `patch:` entry or pnpm
`patchedDependencies`) and the postinstall that applies them. Read each
patch, and remove it if v45 covers it (for example horizontal bars:
`orientation="horizontal"`) or update it for v45. Set "victory-native"
to "^45.0.0" in package.json and install. Then delete node_modules and
install again from the lockfile (for example `npm ci`): a plain install
can skip the postinstall and hide a patch that no longer applies.

Step 2. Only if the project was on 43.x: a component rendered inside a
chart (from its children or from `renderOutside`) that calls
`useContext` on one of the app's own contexts now gets the context's
default value. This includes calls through the app's own hooks, such as
a `useTheme` that calls `useContext`. Add that context to the chart's
`contexts` prop, for example `contexts={[ThemeContext]}`.

Part A: code changes (search the project for each pattern)

A1. `CartesianAxis` (removed). Delete the element and move its settings to
    CartesianChart props: `xAxis={{ font, ... }}`, `yAxis={[{ font, ... }]}`,
    `frame={{ ... }}`. `axisOptions` still works.

A2. `handleTouch(` (deprecated). Rename to `selectAt(` with the same
    arguments. Delete any `state.isActive.value = true` written just before
    the call. Where a tooltip is shown on `state.isActive`, show it on
    `state.isActive.value || state.isSelected.value`. The chart writes
    the press values after the call returns. Move a read of them from the
    line after the call into `onSelectionChange` or a worklet. To hide
    the tooltip, call `ref.current?.actions.clearSelection(state)`. If the call ran inside a
    worklet, use the shared-value `actionsRef` instead of `ref.actions`.
    After `selectAt`, the chart holds a selection: when the user scrubs
    and lifts the finger, the press values go back to the selected point.
    If the scrub should win, set `chartPressConfig.selectOnRelease: true`;
    the press then selects where it ends.

A3. Scale types. Where a chart scale (`xScale`, `yScale` from the render
    function, `useCartesianChartContext()`, or an `onScaleChange` callback)
    is typed `ScaleLinear` or `Scale`, use
    `import { type ChartScale } from "victory-native"`. Where code calls
    `tickFormat`, `nice`, `clamp`, `interpolate`, `unknown` or `rangeRound`
    on a chart scale, build a d3 scale with its domain and range:
    `scaleLinear().domain(xScale.domain()).range(xScale.range())`, or
    `scaleLog()` on a log axis, `scaleUtc()` or `scaleTime()` on a "utc"
    or "time" axis, and a call of the app's own factory on a factory axis.
    Import these from `d3-scale`; add it to the app's dependencies if the
    package manager does not hoist it.

A4. Transform state fields. Replace reads of `state.offset` or
    `state.origin` (from `useChartTransformState`) with `state.window.value`
    (`{ x: [from, to], y: [from, to] }`, fractions of the plot) or
    `state.matrix.value`. `window` changes on pan and on zoom; there is no
    pan-only value. To show "view changed", check whether `window.x` or
    `window.y` differs from `[0, 1]`. A transform state built by hand (not from
    `useChartTransformState`) needs
    `window: makeMutable<ChartTransformState["window"]["value"]>({ x: [0, 1], y: [0, 1] })`
    and
    `phase: makeMutable<"idle" | "gesturing" | "settling">("idle")`. A press
    state built by hand (not from `useChartPressState`) needs
    `isSelected: makeMutable(false)` only if the app passes it to
    victory-native. Check the call sites first, and leave the app's own
    gesture state alone.

A5. Animations on `state.matrix`. Replace `withTiming`, `withSpring` or
    similar on `state.matrix.value` with
    `ref.current?.actions.setViewport(window, { animate: true })` or
    `resetViewport({ animate: true })`. `setViewport` takes data units.
    To turn a target matrix `m` into a window, read
    `{ scaleX, scaleY, translateX, translateY }` from
    `getTransformComponents(m)`. Then pass
    `x: [xScale.invert((left - translateX) / scaleX), xScale.invert((right - translateX) / scaleX)]`
    and
    `y: [yScale.invert((bottom - translateY) / scaleY), yScale.invert((top - translateY) / scaleY)]`.
    Take `xScale`, `yScale` and the `chartBounds` sides from the render
    function.

A6. Frame-by-frame reads during pan and zoom. Values from
    `useCartesianTransformContext()` and `onScaleChange` now update only when
    the ticks change and when the view stops. If code uses them for something
    that must follow the finger every frame (a live range readout, a custom
    overlay), read `state.window` or `state.matrix` from
    `useChartTransformState` in `useDerivedValue` instead. For a live
    visible x range on a linear axis, map the window onto the unzoomed
    domain: `from = d0 + window.x[0] * (d1 - d0)` and
    `to = d0 + window.x[1] * (d1 - d0)`, where `d0` and `d1` are
    `xScale.invert(chartBounds.left)` and `xScale.invert(chartBounds.right)`,
    computed on the JS thread with the `xScale` and `chartBounds` from the
    render function (not the rescaled scale from `onScaleChange`).

A7. Press state types. `useChartPressState` widens a single literal x
    (from an init written `as const`) to `number` or `string`. Where code
    names the state's type as `ChartPressState<typeof INIT>` for an
    `as const` `INIT`, use `typeof state`. In a function generic over the x
    type `X`, write `ChartPressState<{ x: ChartPressX<X>; y: … }>`.

A8. `usePrevious` (deprecated, removed in v46). Replace the import from
    victory-native with a copy of the hook in the app, so the first
    render still returns the current value:
    `function usePrevious<T>(value: T) { const ref = useRef(value);`
    `useEffect(() => { ref.current = value; }, [value]); return ref.current; }`
    Leave `axisOptions` and `axisOptions.axisScales` as they are. They
    still work.

A9. `Date` x values. Press `x.value` and `points[].xValue` are now epoch
    milliseconds (a number). Where code calls Date methods on them, wrap
    the value in `new Date(value)`.

A10. Synced charts. Charts that share one `transformState` now line up by
    window. Where code in a chart other than the first one reads
    `state.matrix` to draw, compute the position from `state.window.value`
    and that chart's own `chartBounds` in `useDerivedValue`:
    `left + ((x - left) / (right - left) - from) * (right - left) / (to - from)`,
    where `left` and `right` are that chart's `chartBounds.left` and
    `chartBounds.right`, `x` is the untransformed position (that chart's
    render-function `xScale(value)`), and `[from, to]` is `window.x`. Use
    `window.y` with `top` and `bottom` for y. Use `useCartesianTransformContext()`
    only for values that may lag during a gesture.

A11. `<StackedArea>`, `<StackedBar>` or `<HorizontalStackedBar>` with
    children. Remove the children; they never drew. For content inside
    each layer or segment, return `children` from `areaOptions`
    (`StackedArea`) or `barOptions` (`StackedBar`, `HorizontalStackedBar`).

A12. `yIndex` with a press state that tracks only some y keys, or lists
    them in another order than `yKeys`. Find charts whose
    `chartPressState` `y` keys are not the chart's `yKeys` in the same
    order, and code that reads `state.yIndex.value`. `yIndex` is now the
    index in `yKeys`, and the stack counts every key in `yKeys` order (on
    a vertical chart with several `yAxis` entries, every key of the axis
    that places `yKeys[0]`). Read the key as `yKeys[yIndex]`, not from the
    press state's keys. Where the chart draws a stack next to other
    series (a line over a `StackedBar`), reorder `yKeys`. Put the stacked
    keys first, in the order of the `StackedBar` `points`. Update code
    that looks up a list by `yIndex` to the new order. A press above
    the stack can now name a key after the stack; treat a `yIndex` past
    the stacked keys as no segment.

A13. Readonly input types. Chart inputs that take arrays are now typed
    readonly. Find code that reads an array from a `ChartPressPanConfig`
    (an offset range such as `activeOffsetX`, or
    `simultaneousWithExternalGesture`) and passes it where a mutable
    array is required. TypeScript reports an error there. Copy the array:
    `[...list]`. For an offset that is a number or a range,
    use `typeof offset === "number" ? offset : [offset[0], offset[1]]`.

A14. Fonts changed in place. The chart keeps the measured width of each
    axis label per font object. Find code that calls a font setter other
    than `setSize` (for example `setTypeface`, `setScaleX` or
    `setEmbolden`) on a font that a chart axis uses. Create a new font
    there instead, and pass the new font to the chart. Create it once,
    for example with `useFont` or in `useMemo`. The chart compares fonts
    by identity. A new font on each render makes it rebuild its scales
    and points on each render.

A15. Horizontal charts (`orientation="horizontal"`, also ones you made
    from a patch). Keep every category as a data row, with `null` for
    its missing values: the chart keeps that row's space and label. Do
    not build the category list from only the rows that have values.

Part B: behaviour changes (show each one found to the developer, and ask
before you change it)

B1. `domainPadding` is now exact pixels. Every chart that sets it looks
    slightly different: x data sits a little further from the plot edges,
    y data a little closer. To restore: adjust the padding values until
    the chart matches the 44.x look.
B2. On a vertical chart, a y domain the app passes (`domain={{ y: [...] }}`,
    `yAxis[i].domain`, or `yAxis[i].tickValues`) is no longer rounded
    outward. `[3, 97]` now
    draws 3 to 97, not 0 to 100. To restore: pass the rounded bounds.
B3. Press values reset to their initial values when the chart's data
    changes. Look for code that reads `state.x.value.value` or
    `state.y[key].value.value` outside an active press and expects the
    last pressed point. To restore: add `selectOnRelease: true` to the
    chart's `chartPressConfig` and keep its other keys, or copy the value
    out while `isActive` is true.
B4. Indexes now count in the app's `data` order. This matters only for
    charts with numeric or date x where `data` is not sorted by x. Look for
    code that uses `matchedIndex`, `datumIndex` or `rowIndex` as a position
    in `points`. To restore: sort `data` by x before passing it.
B5. Log axes draw fewer ticks. Look for `scale: "log"` on `xAxis` or a
    `yAxis` entry, a log scale factory, or `"log"` in
    `axisOptions.axisScales`, with no `tickValues`. To restore: pass
    `tickValues` with the 44.x ticks (every subdivision over the domain:
    1, 2, … 9, 10, 20 …), with no `tickCount` (or a `tickCount` equal to
    the list's length).
B6. Web only: hover is on by default. On the web, when the primary pointer
    can hover (a mouse or trackpad), a pointer over a chart with a press
    state drives the first press state: `isActive` is true, and
    `matchedIndex`, `x` and `y` follow the pointer. Look for code that runs
    side effects when `isActive` turns true or when those values change. To
    restore: add `hover: false` to the chart's `chartPressConfig` and keep
    its other keys.
B7. A chart with no `yAxis` and no `axisOptions` no longer draws a y grid.
    In 44.x it drew grey horizontal grid lines anyway, also with only
    `xAxis`. Look for charts that have neither `yAxis` nor `axisOptions`.
    To restore: add `yAxis={[{}]}`.
B8. Explicit `tickValues` are all drawn when `tickCount` is not set. In
    44.x a list longer than 5 was thinned to 5 ticks. Look for `tickValues`
    with more than 5 entries and no `tickCount` (on `xAxis`, a `yAxis`
    entry or `axisOptions`) in the props the chart really gets, also when
    they are built from config or parsed data. Render-function
    `xTicks`/`yTicks` change the same way. To restore: set `tickCount: 5`.
B9. A later linear y axis, next to a linear first axis with evenly spaced
    ticks, with no `tickValues`, `domain`, `domain.y` or y `viewport`,
    labels round values at the shared grid lines. Its series can sit at a
    different height than in 44.x. To restore: pass that entry
    `domain: [min, max]`, its data's min and max rounded outward as d3
    `scale.nice()` does.
B10. Category x labels fit the plot. This applies to a vertical chart
    with a category x axis (non-numeric x values), a `font` or
    `labelRenderer`, and no x `tickCount` or `tickValues`. It draws as many labels as fit at an
    even stride, not 5: every category, or every Nth one from the first.
    Render-function `xTicks` hold the fitted ticks. A week of days now
    shows all 7; long labels on a narrow chart show fewer than 5. To
    restore: set `tickCount: 5` on `xAxis` (or `axisOptions`).
B11. Bars on a later y axis. The last `yAxis` entry whose `yKeys` list
    a key places that key. A `Bar`, `BarGroup.Bar` or `StackedBar` of a
    key that a later entry places now starts at that axis's 0, and a
    `StackedBar` stacks in that axis's units. In 44.x these bars started
    at the first axis's 0. Look for charts with two or more `yAxis`
    entries that draw bars, or call `useBarPath`, `useBarGroupPaths` or
    `useStackedBarPaths`, for a key of a later entry. Code that rescaled
    those values for the 44.x start is no longer needed; show it to the
    developer. If the developer keeps v45, remove that rescaling. To
    restore: keep the rescaling and give the bar a copy of its points,
    for example `points.vol.map((p) => ({ ...p }))`. For a `StackedBar`,
    copy the first array. A copy draws on the first axis. Tell the
    developer what a copy costs. When `data` is not sorted by x,
    `datumIndex` counts in `points` order. On a copied `StackedBar`, a
    press still reads the stack on the axis of `yKeys[0]`, so `yIndex`
    can name the wrong segment.
B12. `StackedArea` with `connectMissingData`. In 44.x the prop did
    nothing. Now a missing value between two present values of a layer
    takes the value on the straight line between them, and the layers
    above sit on it. Look for `connectMissingData` set to true on
    `StackedArea`. To restore: remove the prop.
B13. `Pie.Slice` with a `label` prop. In 44.x the prop drew nothing; now
    it draws the slice's label. Look for `label=` on a `Pie.Slice` that
    has no `Pie.Label` child. To restore: remove the prop.
```

## Breaking changes

### Peer dependency floors are raised

v45 needs newer versions of React Native and its gesture and animation libraries:

| Peer                           | 44.x             | v45               |
| ------------------------------ | ---------------- | ----------------- |
| `react-native`                 | `>=0.79`         | `>=0.86`          |
| `react-native-reanimated`      | `>=4.1.7 <5.0.0` | `>=4.5.0 <5.0.0`  |
| `react-native-worklets`        | `>=0.7.0`        | `>=0.10.0`        |
| `react-native-gesture-handler` | `>=2.0.0 <4.0.0` | `>=2.32.0 <4.0.0` |

React, `react-native-skia` and the runtime dependencies do not change. These floors are the versions in Expo SDK 57, so an Expo app needs SDK 57 or newer; SDK 56 and older ship older React Native, Reanimated, Worklets and Gesture Handler versions.

**What to change.** Upgrade React Native (in Expo, the SDK) before you upgrade victory-native, and do it as its own change. Use the [Reanimated compatibility table](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) to pick a Reanimated and Worklets pair for your React Native version. If you cannot upgrade yet, stay on victory-native 44.x.

### Hover is on by default on the web

On the web, a chart with a press state now follows a mouse or trackpad pointer: `isActive` is `true` and the state shows the datum under the pointer, as during a press. Hover never selects. It is on when the browser's primary pointer can hover, so phone browsers do not change. Native platforms do not change.

**What to change.** Code that runs side effects when `isActive` turns `true` or when `matchedIndex` changes (haptics, `runOnJS`) now also runs on hover. To keep the 44.x web behaviour, add `hover: false` to the chart's `chartPressConfig`. See [Hover](./cartesian/chart-gestures.mdx#hover).

### A chart without `yAxis` draws no y grid

A `CartesianChart` with no `yAxis` and no `axisOptions` no longer draws y grid lines, as the docs always said. In 44.x it drew grey horizontal grid lines at the default ticks, also when only `xAxis` was set.

**What to change.** To keep the grid, add `yAxis={[{}]}`. It draws the same lines; add a `font` to draw labels too.

### Explicit `tickValues` are all drawn

When an axis has `tickValues` and no `tickCount`, every value is drawn, and the render-function `xTicks`/`yTicks` hold every value. In 44.x the list was thinned to the default `tickCount` of 5, so a longer list lost ticks unless you also set `tickCount` to its length. This applies to `xAxis`, each `yAxis` entry and `axisOptions`. A `tickCount` you set still thins the list, and `tickCount: 0` still hides the ticks.

**What to change.** Nothing, if you set `tickCount` to the list's length. To keep the 44.x thinning, set `tickCount: 5`.

### Category x labels fit the plot

A vertical chart with non-numeric x values (strings, or `Date`s without a time scale), a `font` or `labelRenderer`, and no x `tickCount` or `tickValues` now draws as many category labels as fit at an even stride. When they do not all fit, it labels every Nth category from the first, with even gaps, so the last category can be unlabelled. The render-function `xTicks` hold the fitted ticks. In 44.x it drew 5, so a week of days lost 2 labels and long labels could overlap. A `tickCount` you set still picks that many labels, the first and last included, as in 44.x.

**What to change.** To keep 5 labels, set `tickCount: 5` on `xAxis` (or `axisOptions`).

### Log axes draw fewer ticks

A log axis thins its generated ticks with the scale's own `tickFormat`: a tick that the format leaves unlabelled is dropped. With the default tick count, a domain of `[1, 1024]` draws 1, 10, 100 and 1000, and `[1, 100]` draws 1, 2, 10, 20 and 100. In 44.x a log axis over fewer decades than its tick count drew a tick and a grid line at every subdivision (1, 2, 3 … 9, 10, 20 …), so its labels overlapped. If thinning would leave fewer than 2 ticks, none are dropped. This applies to x and y, with or without a `viewport` or a transform. Linear and time axes do not change.

**What to change.** Nothing, if the chart reads well with fewer ticks. To keep the 44.x ticks, or minor grid lines, pass `tickValues` and leave `tickCount` unset, or set it to the list's length ([Explicit `tickValues` are all drawn](#explicit-tickvalues-are-all-drawn)).

### A later y axis labels round values

A linear `yAxis` entry after the first labels round values at the first axis's tick heights: `600, 400, 200`, not `587.5, 400, 212.5`. For that, it picks its own domain, which puts values stepped by 1, 2 or 5 times a power of 10 at those heights and keeps its data inside the plot. So its series can sit at a different height than in 44.x. This applies when both axes are linear, the first axis's ticks are evenly spaced, and the later entry has no `tickValues` and nothing fixes its domain (`yAxis[i].domain`, `domain.y` or a y `viewport`). Otherwise the later axis reads the first axis's ticks through its own scale, as in 44.x.

**What to change.** Nothing, if the round labels suit the chart. To keep the 44.x position of the series, pass that entry `domain: [min, max]`: its data's min and max, rounded outward as d3 `scale.nice()` does.

### Bars on a later y axis start at that axis's 0

The last `yAxis` entry whose `yKeys` list a key places that key. A `Bar`, `BarGroup.Bar` or `StackedBar` of a key that a later entry places now starts at that axis's 0, and a `StackedBar` stacks in that axis's units. The `useBarPath`, `useBarGroupPaths` and `useStackedBarPaths` hooks do the same. In 44.x these bars started at the first axis's 0. Points you build yourself (for example with `map` and a spread) use the first axis, as before; slices and filters of `points` keep their axis. Charts with one y axis do not change.

**What to change.** If your app rescaled the values of these bars to make up for the 44.x start, remove the rescaling. To draw a bar on the first axis as in 44.x, give it a copy of its points, for example `points.vol.map((p) => ({ ...p }))` (for a `StackedBar`, a copy of the first array). A copy has two costs. When `data` is not sorted by x, `datumIndex` counts in `points` order. Also, a press on a copied `StackedBar` still reads the stack on the axis that places `yKeys[0]`, so `yIndex` can name the wrong segment.

### Press values reset to their initial values when data changes

When the chart's data content changes and no finger or hover pointer holds a press state, the state goes back to the values `useChartPressState` created it with: `x.value` and every `y[key].value`, as well as `isActive`, `matchedIndex`, `yIndex` and the positions. In 44.x the positions and indexes were reset, but `x.value` and `y[key].value` kept the last pressed point. A press on a chart with no data also reports the initial values.

"Data changed" now means different content: other x or y values, a different `xKey`, or a different set of `yKeys`. A new `data` array with the same values (for example one built inline on every render) no longer resets press state at all. Mounting a chart does not reset it. A press in progress is never reset: it re-reads the point under the finger. Press states built by hand, without `useChartPressState`, keep their values as before.

```tsx
const { state } = useChartPressState({ x: 0, y: { highTmp: 0 } });

// The user presses at x = 7, lifts, then `data` gets new values.
// 44.x: state.x.value.value === 7,
//       state.y.highTmp.value.value === <last pressed value>
// v45:  state.x.value.value === 0, state.y.highTmp.value.value === 0
//       (the initial values),
//       state.matchedIndex.value === -1
```

**What to change.** To keep a value across data updates, make it a selection: add `selectOnRelease: true` to the chart's `chartPressConfig` and keep its other keys, or call `select(state, index)` on the chart's `ref.actions`. A selection follows its x value through data changes, and clears when that x value is gone (see [Selection](./cartesian/chart-gestures.mdx#selection)). Or copy the value out while the press is active:

```tsx
const { state } = useChartPressState({ x: 0, y: { highTmp: 0 } });
const last = useSharedValue({ x: 0, y: 0 });

useAnimatedReaction(
  () =>
    state.isActive.value
      ? { x: state.x.value.value, y: state.y.highTmp.value.value }
      : null,
  (next) => {
    if (next) last.value = next;
  },
);
```

### `yIndex` counts every key in `yKeys`

`yIndex` is the index in `yKeys` of the series it names. To find a stacked segment, the chart stacks every y key in `yKeys` order, whichever keys the press state tracks. In 44.x a press state that tracked only some y keys, or listed them in another order than `yKeys`, stacked only its own keys, in its own order. `yIndex` was the position among them. A press state that lists every y key in `yKeys` order reports the same `yIndex` as before.

This affects charts that draw a stack next to other series, where the press state lists the stacked keys first, in another order than `yKeys`, to keep `yIndex` on the stack. In JavaScript, a press state can also leave the other keys out, with the same result.

```tsx
// A revenue line over a StackedBar of costA and costB.
// data: { month: number; revenue: number; costA: number; costB: number }[]
const { state } = useChartPressState({
  x: 0,
  y: { costA: 0, costB: 0, revenue: 0 },
});

// 44.x: the stack is costA, costB, revenue. A press on costB reports yIndex 1.
// v45: the stack is revenue, costA, costB. The revenue value counts as
//      the first segment, so a press on the bars can name the wrong one.
<CartesianChart
  data={data}
  xKey="month"
  yKeys={["revenue", "costA", "costB"]}
  chartPressState={state}
>
  {/* … */}
</CartesianChart>;
```

**What to change.** List the stacked keys first in `yKeys`, in stack order (the order of the `StackedBar` `points`), and read the key as `yKeys[yIndex]`, not from the press state's keys:

```tsx
// v45: a press on costB reports yIndex 1, and yKeys[1] is "costB".
<CartesianChart
  data={data}
  xKey="month"
  yKeys={["costA", "costB", "revenue"]}
  chartPressState={state}
>
  {/* … */}
</CartesianChart>
```

Code that looks up a list by `yIndex` (colours, labels) must follow the new `yKeys` order. The keys after the stack still stack on top of it, so a press above the bars can name one of them (here `revenue`, index 2). Treat a `yIndex` past the stacked keys as no segment. On a vertical chart with several `yAxis` entries, the press stacks only the keys of the axis that places `yKeys[0]`, so keys on another axis do not stack.

### `domainPadding` is exact pixels

`domainPadding` is documented as pixels between the plot edge and the data. With a `viewport` it already was on x, and on y when the y domain was already round. Without one:

- on x, padding was squeezed by the plot width (25 px on a 300 px plot came out as 21.4 px);
- on y, the scale was niced after padding, which changed the space (10 px on `[0, 10]` came out as 25 px on a 300 px tall plot, and 7.7 px on a 100 px one).
- on a horizontal chart, y was not niced: its padding was squeezed by the plot height, as on x.

Now a y bound taken from the data is niced first, and the padding is added in exact pixels, so the domain ends sit exactly `domainPadding` from the plot edges. `chartBounds` still describe the outer plot, padding included. Padding wider than the plot is scaled down until the data collapses to one point; it no longer flips the axis. Negative padding counts as 0.

**What to change.** Usually nothing: the new output is what the docs always described. Data on x now sits a little further in from the plot edges, and data on y reaches closer to them. To get roughly the old x look back, size the padding from the plot width:

```tsx
const [plotWidth, setPlotWidth] = useState(0);
// The old effective padding for 25 px on each side.
const p = plotWidth ? (25 * plotWidth) / (plotWidth + 50) : 25;

<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  domainPadding={{ left: p, right: p }}
  onChartBoundsChange={(b) => setPlotWidth(b.right - b.left)}
>
  {/* … */}
</CartesianChart>;
```

For y, raise the top and bottom padding, or widen `domain.y`, until the gaps above and below the data match.

### A y domain you give is used exactly

The y scale used to be niced unconditionally, so the bounds you passed were rounded outward: `domain={{ y: [3, 97] }}` drew 0 to 100. Now a bound from `domain.y`, `yAxis[i].domain` or the extent of `yAxis[i].tickValues` is used exactly. Only a bound taken from the data is niced. An end the chart has to replace is still niced: both ends of a single-value domain, and an end a log axis cannot place (0, or an end whose sign differs from the other).

Each end is resolved on its own, in this order: `domain.y`, then `yAxis[i].domain`, then the `tickValues` extent, then the data. So `domain={{ y: [0] }}` keeps 0 and still nices the data's upper bound, and `yAxis[0].domain: [0]` with `tickValues` up to 120 runs from 0 to 120. In 44.x a one-ended `yAxis[i].domain` replaced the whole `tickValues` extent, so the upper end came from the data. x is never niced, and horizontal charts are unchanged.

```tsx
// 44.x: draws 0 to 100. v45: draws 3 to 97.
<CartesianChart data={data} xKey="x" yKeys={["y"]} domain={{ y: [3, 97] }}>
  {/* … */}
</CartesianChart>
```

**What to change.** Pass the rounded bounds yourself, or drop the bound you want rounded so it comes from the data:

```tsx
// Keep the old look:
<CartesianChart data={data} xKey="x" yKeys={["y"]} domain={{ y: [0, 100] }}>
  {/* … */}
</CartesianChart>

// Or fix only the low end; the top comes from the data and is niced:
<CartesianChart data={data} xKey="x" yKeys={["y"]} domain={{ y: [0] }}>
  {/* … */}
</CartesianChart>
```

### Scales are typed as `ChartScale`

Every public scale slot is typed as `ChartScale` instead of d3's `ScaleLinear`: the render arguments (`xScale`, `yScale`), `useCartesianChartContext()`, `onScaleChange(xScale, yScale)`, and the axis and frame props. `ChartScale` is a small structural type for a continuous, invertible scale: call it, `domain`, `range`, `invert`, `ticks` and `copy`. `ChartScale` and `ChartScaleFactory` are exported, and `Scale` is now a deprecated alias of `ChartScale`.

Only the types changed. Preset axes still hold d3 scales: `"linear"`, `"time"` and `"utc"` hold a linear scale (over epoch milliseconds for time axes), and `"log"` holds a log scale.

TypeScript code is affected when it:

- stores a chart scale in something typed `ScaleLinear`;
- annotates an `onScaleChange` callback with `ScaleLinear`;
- calls a d3-only member on a chart scale, through `ScaleLinear` or the old `Scale` alias: `tickFormat`, `nice`, `clamp`, `interpolate`, `unknown` or `rangeRound`.

Your own d3 scale passed where the library takes a `ChartScale` still compiles. JavaScript code is not affected.

```tsx
// 44.x
import type { ScaleLinear } from "d3-scale";

const [x, setX] = useState<ScaleLinear<number, number>>();
<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  onScaleChange={(xScale: ScaleLinear<number, number>) => setX(() => xScale)}
>
  {({ xScale }) => {
    const format = xScale.tickFormat(5);
    /* … */
  }}
</CartesianChart>;
```

```tsx
// v45
import { scaleLinear } from "d3-scale";
import { CartesianChart, type ChartScale } from "victory-native";

const [x, setX] = useState<ChartScale>();
<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  onScaleChange={(xScale: ChartScale) => setX(() => xScale)}
>
  {({ xScale }) => {
    // A d3 scale with the chart scale's domain and range has every d3 member.
    const format = scaleLinear()
      .domain(xScale.domain())
      .range(xScale.range())
      .tickFormat(5);
    /* … */
  }}
</CartesianChart>;
```

**What to change.** Annotate with `ChartScale`. For a d3-only member, build a d3 scale with the chart scale's `domain()` and `range()`: `scaleLinear()` on a linear axis, `scaleLog()` on a log axis, `scaleUtc()` or `scaleTime()` on a `"utc"` or `"time"` axis (its `tickFormat` formats dates), and a call of your own factory on a factory axis, which keeps its base or exponent. It needs no cast, and a member such as `nice` changes your copy, not the chart's scale. Import the d3 scale from `d3-scale`; with pnpm or Yarn Plug'n'Play, add `d3-scale` to your app's dependencies. d3-zoom's `rescaleX` and `rescaleY` accept a `ChartScale` and return one, so they need no cast.

### New required fields on transform and press states

`ChartTransformState` (from `useChartTransformState`) has two new fields: `window`, the visible part of the plot per axis as fractions of the unzoomed plot, and `phase`, `"idle"`, `"gesturing"` or `"settling"`. `ChartPressState` has a new `isSelected` shared value (`PolarPressState`, new in v45, has it too).

States made with `useChartTransformState` and `useChartPressState` have these fields already. A state built by hand must add them: a transform state without `window` and `phase` fails to typecheck and throws at runtime; a press state without `isSelected` fails to typecheck.

`origin` and `offset` on the transform state are deprecated and no longer written: they keep their initial values. Read `state.matrix` or `state.window` instead. Writing `state.matrix` still works; the chart shows a write as it is and applies `panBounds` and `zoomLimits` to it. To animate the view, use the new `setViewport` or `resetViewport` actions with `animate`: a Reanimated animation such as `withTiming` on `state.matrix` does not animate the view correctly, because Reanimated reads the 16 numbers in its own layout and drops the translation.

**What to change.** Prefer the hooks. If you build a state by hand, add the new fields with their resting values, and read `window` instead of `offset`:

```tsx
// A hand-built transform state, v45
import type { ChartTransformState } from "victory-native";

const state: ChartTransformState = {
  // …the 44.x fields…
  window: makeMutable<ChartTransformState["window"]["value"]>({
    x: [0, 1],
    y: [0, 1],
  }),
  phase: makeMutable<"idle" | "gesturing" | "settling">("idle"),
};
// A hand-built press state that you pass to a chart also needs
// isSelected: makeMutable(false).
```

```tsx
// 44.x
const { state } = useChartTransformState();
const pan = useDerivedValue(() => state.offset.value); // a matrix

// v45
const { state } = useChartTransformState();
const visibleX = useDerivedValue(() => state.window.value.x); // [from, to]
```

### `useChartPressState` widens a literal x

`useChartPressState` types its state's x with the new `ChartPressX`: a single literal, such as `x: 0` from an init written `as const`, widens to `number` or `string`, so the chart accepts the state. In 44.x the state kept the literal, and the chart rejected it. A union of literals, a branded type and a template literal are kept. `ChartPressState<I>` itself does not widen.

Two ways to name the state's type no longer compile: `ChartPressState<typeof INIT>` for an init written `as const`, and `ChartPressState<{ x: X; … }>` in a function generic over the x type `X`.

**What to change.** Name the state with `typeof state`, or write its x as `ChartPressX<…>`:

```tsx
import {
  type ChartPressState,
  type ChartPressX,
  type InputFieldType,
  useChartPressState,
} from "victory-native";

// 44.x
function usePressAt<X extends InputFieldType>(
  x: X,
): ChartPressState<{ x: X; y: { high: number } }> {
  return useChartPressState({ x, y: { high: 0 } }).state;
}

// v45
function usePressAt<X extends InputFieldType>(
  x: X,
): ChartPressState<{ x: ChartPressX<X>; y: { high: number } }> {
  return useChartPressState({ x, y: { high: 0 } }).state;
}
```

### Chart inputs are typed readonly

The array inputs of `CartesianChart` and `PolarChart` are typed readonly: `data`, `yKeys`, `domain`, `viewport`, each axis's `tickValues`, `yKeys` and `domain`, the `yAxis` list, and the arrays in `transformConfig` and `chartPressConfig.pan`. A value written `as const` now fits, and a mutable array still fits, so code that passes these props needs no change.

Code that reads one of these arrays back from a victory-native type gets a readonly array. In 44.x, the one such type a project could import was `ChartPressPanConfig`: its offset ranges and `simultaneousWithExternalGesture` are now readonly. The types new in v45 read the same way, for example `CartesianChartProps["yKeys"]` and the `yKeys`, `tickValues` or `domain` of an `XAxisConfig` or `YAxisConfig`. Where code passes such an array to something that requires a mutable array, it does not compile.

**What to change.** Copy the array where a mutable one is required: `[...props.yKeys]`. For an offset that is a number or a range, use `typeof offset === "number" ? offset : [offset[0], offset[1]]`.

### `Date` x values

On native, a chart whose x column holds `Date`s threw "[Worklets] Cannot copy value of type `Date`" on mount. A `Date` now crosses to the UI thread as epoch milliseconds: press `x.value` and each point's `xValue` hold a number. Read a date back on the JS thread with `new Date(value)`. `formatXLabel`, a horizontal chart's category `formatYLabel` and a `labelRenderer` still receive the `Date`. On web, where such a chart may have rendered in 44.x, press `x.value` and `points[].xValue` change from a `Date` to a number.

**What to change.** Where code calls `Date` methods on press `x.value` or `points[].xValue`, wrap the value in `new Date(value)`.

### `handleTouch` is now `selectAt`, and it selects

`selectAt(state, x, y)` replaces `handleTouch(state, x, y)`. `handleTouch` still works, does the same, and warns once in development.

`selectAt` on one of the chart's own press states selects the category at that point. It writes the same values as before and sets `isSelected`. The state ends inactive and selected (`isActive` false, `isSelected` true), and a later data change keeps the selection on its x value instead of resetting the state. For any other press state it writes the values as before, without selecting.

`ref.actions` methods called from JS run on the UI thread, so values read right after the call are not updated yet (`selectAt` on a press state that is not one of the chart's still runs on the calling thread, as `handleTouch` did), and `ref.actions` methods can no longer be called from a worklet. Use a shared-value `actionsRef` there.

**What to change.** Rename `handleTouch` to `selectAt`. Show the tooltip on `isActive || isSelected`, drop any `isActive` write before the call, and read the values in a worklet or `onSelectionChange`, not right after the call:

```tsx
// 44.x: set isActive, then write the values
state.isActive.value = true;
chartRef.current?.actions.handleTouch(state, x, y);
// tooltip shown on state.isActive

// v45: selectAt selects; show the tooltip on either flag
chartRef.current?.actions.selectAt(state, x, y);
const showTooltip = useDerivedValue(
  () => state.isActive.value || state.isSelected.value,
);
```

To remove the tooltip, call `clearSelection(state)` on `ref.actions`.

### The transform context and `onScaleChange` follow the ticks

During pan and zoom the chart no longer re-renders React on every frame. Axes, labels and grid lines follow the gesture on the UI thread. `useCartesianTransformContext()` and `onScaleChange` now update only when the axes need a new set of ticks (the view has moved more than a quarter of its width or height, or its visible span has changed by more than 10%, since the last set), when the plot area is resized, and once more when the view comes to rest. They lag during a gesture and are exact at rest, whatever moved the view: a gesture, momentum, a snap, `setViewport`, an animation on or a write to `state.matrix`, or a change to the bounds or zoom limits.

**What to change.** Code that follows the view frame by frame, such as a live "visible range" readout or a custom overlay, should read the transform state on the UI thread:

```tsx
// 44.x: every frame on the JS thread
const { k, tx } = useCartesianTransformContext();

// v45: every frame on the UI thread
const { state } = useChartTransformState();
const visibleX = useDerivedValue(() => state.window.value.x);
const matrix = useDerivedValue(() => state.matrix.value);
```

For a live visible range in data units on a linear x axis, map the window onto the domain the plot shows unzoomed. Compute `d0 = xScale.invert(chartBounds.left)` and `d1 = xScale.invert(chartBounds.right)` on the JS thread, with the `xScale` and `chartBounds` from the render function (not the rescaled scale from `onScaleChange`), then:

```ts
const visibleRange = useDerivedValue(() => {
  const [from, to] = state.window.value.x;
  return [d0 + from * (d1 - d0), d0 + to * (d1 - d0)];
});
```

On synced charts with different plot areas, `state.matrix` is the first chart's matrix; see [Synced charts align per plot](#synced-charts-align-per-plot).

`onScaleChange` also fires once per change of the rescaled domain or range. In 44.x, under a transform that was not the identity, it fired again on every effect run, so an inline callback that set state could re-render without end. Code that counted calls sees fewer.

### Indexes count in your `data` order

With numeric x, or x on a time scale, the chart draws its data sorted by x. It sorts a copy: your `data` array is never changed. Every index the chart takes or reports is now an index into your `data`, in your order:

- a press state's `matchedIndex`, and the index `onSelectionChange` reports;
- the index you pass to `select` and `initialSelectedIndex`;
- `datumIndex` (and `rowIndex`) in `StackedBar` and `HorizontalStackedBar` `barOptions`, and `datumIndex` in `Candlestick` `candleOptions` and `CandlestickGeometry`.

In 44.x, `matchedIndex` and the mark `datumIndex` and `rowIndex` counted in the sorted order. The selection APIs (`select`, `initialSelectedIndex`, `onSelectionChange`) are new in v45 and count in `data` order. Data that is already sorted by x, and string x, give the same indexes as before. The `points` in the render function stay in x order, as the chart draws them.

```tsx
const data = [
  { day: 3, sales: 30 },
  { day: 1, sales: 10 },
  { day: 2, sales: 20 },
];
// A press on day 3:
// 44.x: state.matchedIndex.value === 2 (day 3 is last after sorting)
// v45:  state.matchedIndex.value === 0, so data[0] is the datum shown
```

**What to change.** If you sorted `data` yourself to match the chart's indexes, nothing changes. If you looked up an index in a sorted copy, look it up in `data` instead. If you use a chart index as a position in `points` (for example `points.y[state.matchedIndex.value]`, or `i === matchedIndex` in `points.y.map((point, i) => …)`), it no longer matches when `data` is out of x order. Sort `data` by x before you pass it, or match points by `xValue`. The `key` of a stacked bar or candlestick path also follows `datumIndex`.

### `CartesianAxis` is removed

The `CartesianAxis` component is no longer exported. It was deprecated in 41.4.0 in favour of the `xAxis`, `yAxis` and `frame` props on `CartesianChart`. The `axisOptions` prop still works as before.

**What to change.** Remove the `CartesianAxis` element and pass the same settings to the chart:

```tsx
// Before
<CartesianChart data={data} xKey="x" yKeys={["y"]}>
  {({ points, xScale, yScale, xTicks, yTicks }) => (
    <>
      <CartesianAxis
        xScale={xScale}
        yScale={yScale}
        xTicksNormalized={xTicks}
        yTicksNormalized={yTicks}
        font={font}
      />
      <Line points={points.y} color="red" strokeWidth={3} />
    </>
  )}
</CartesianChart>

// v45
<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  xAxis={{ font }}
  yAxis={[{ font }]}
  frame={{ lineWidth: 1 }}
>
  {({ points }) => <Line points={points.y} color="red" strokeWidth={3} />}
</CartesianChart>
```

### Stacked marks take no children

The props of `StackedArea`, `StackedBar` and `HorizontalStackedBar` no longer allow `children`. In 44.x they were allowed, but these marks never drew them. The picture does not change; TypeScript code that passed children stops compiling.

**What to change.** Remove the children. To draw something inside each layer or segment, for example a gradient, return it as `children` from [`areaOptions`](./cartesian/area/stacked-area.md#areaoptions) on `StackedArea`, or from `barOptions` on [`StackedBar`](./cartesian/bar/stacked-bar.md#baroptions) and [`HorizontalStackedBar`](./cartesian/bar/horizontal-stacked-bar.md#baroptions).

### Synced charts align per plot

This applies to charts that share one `transformState` and have different plot areas, for example because their y axis labels have different widths. A lone chart, and synced charts with equal plot areas, do not change.

In 44.x every chart drew `state.matrix` as it was. A pan moved every chart by the same pixels, a pinch zoomed every chart about the same canvas point, and with a left-edge difference of `d` pixels the content was offset by `(zoom − 1) × d`. In v45 the charts share a window, in fractions of the plot area, and each chart shows it on its own plot area:

1. The charts show the same window, so their content lines up at any zoom.
2. `state.matrix` is the matrix of one chart: the first chart, in mount order, that has a layout. The other charts draw another matrix. Code in a child of another chart that reads `state.matrix` (custom drawing, `getTransformComponents(state.matrix.value)`) gets the first chart's pixels.
3. On a chart that is not that first chart, the `tx` and `ty` of `useCartesianTransformContext()` and the scales given to `onScaleChange` describe that chart's own matrix. They no longer equal the components of `state.matrix`. `kx` and `ky` are the same on every chart.
4. A pan on one chart moves the other charts by the same fraction of their own plots, not by the same pixels. A pinch keeps the point under the fingers on the pinched chart; the other charts zoom about the same fraction of their own plots, not about the same canvas point.
5. A write to `state.matrix` is read on the plot area of the first chart that has a layout. When that chart unmounts or loses its layout, the chart writes `state.matrix` again for the next chart's plot area, with no gesture. A Reanimated animation on `state.matrix` that runs across that moment jumps.
6. Also for charts that use one state one after another: when every chart on a state unmounts and a chart with another plot area mounts on it, the new chart shows the window the state had. Before, it drew the old pixel matrix.

This is under "Breaking changes" because of item 2: code that reads `state.matrix` in another chart compiles and ran in 44.x, and now draws in the wrong place.

**What to change.** In a child of a chart, read that chart's transform from `useCartesianTransformContext()`. For a value on the UI thread every frame, compute the chart's matrix from `state.window` (`{ x: [x0, x1], y: [y0, y1] }`) and that chart's `chartBounds`:

```ts
const width = chartBounds.right - chartBounds.left;
const height = chartBounds.bottom - chartBounds.top;
const kx = 1 / (x1 - x0);
const ky = 1 / (y1 - y0);
const tx = chartBounds.left * (1 - kx) - kx * x0 * width;
const ty = chartBounds.top * (1 - ky) - ky * y0 * height;
```

To animate the view of synced charts, use `setViewport` or `resetViewport` with `animate` instead of an animation on `state.matrix`. See [Syncing charts](./pan-zoom.mdx#syncing-charts).

## Behaviour changes on released charts

These changes fix behaviour or change only timing, so they ship as minor or patch changes. They can still change what an existing app shows.

### Pan and zoom

- A pinch zooms about the point under the fingers after any earlier pan or zoom (it used to drift), and pan and pinch compose in any order.
- **Android:** a two-finger pan follows the center of the fingers, as on iOS, instead of the first finger. One-finger pans are unchanged.
- **`PolarChart`:** pinch and pan run at the same time instead of racing.
- A chart that pans only along x lets a parent `ScrollView` take a vertical one-finger drag (over 10 px), and its pan starts after 10 px along x. A chart that pans only along y is the mirror. `activeOffsetX` and `failOffsetY` in `transformConfig.pan` override these distances.
- On a chart with a `transformState` and pinch, a second finger that lands before a press activates goes to the pinch. Before, a slow pinch could become a press on Android.
- Several charts can share one `transformState`. They use the pan bounds, zoom limits and `overscroll` of the chart that mounted first; see [Syncing charts](./pan-zoom.mdx#syncing-charts). 44.x had no limits to share, so there is nothing to change. For charts with different plot areas, see [Synced charts align per plot](#synced-charts-align-per-plot).

### Charts with a static `viewport`

With a `viewport`:

- the frame is drawn around the plot, not the full data domain;
- built-in y labels show only for ticks inside the plot;
- each axis generates its ticks over the visible window instead of the whole domain, so a year of daily data on a 7-day viewport draws day labels where it drew none. The label space an axis reserves is measured from the ticks it draws, so the plot size can change. Explicit `tickValues` are unchanged;
- a y `viewport` over data that is not round fills the plot;
- category labels keep their phase after a pan, and re-space past a 10% change of the visible span.

Without a viewport, two edge cases change: a built-in y label whose tick lies outside the plot (explicit `tickValues` beyond an explicit domain) no longer draws, and a label whose tick is within float error of a plot edge (for example `0.1 * 3` at a domain end of `0.3`) is no longer dropped. On a vertical chart, a built-in y label exactly on the plot bottom stays hidden, as in 44.x; `domainPadding.bottom` shows it.

### Log axes

For the ticks a log axis draws, see [Log axes draw fewer ticks](#log-axes-draw-fewer-ticks).

- A log axis whose domain or `viewport` has an end at 0, or ends of different signs, now draws: the end that is not positive is replaced by the smallest positive value the axis holds below the other end (else a tenth of the other end; with no positive end the axis uses `[1, 10]`), with a development warning. A log y axis whose ends are both negative now draws too. A log y axis with 0 in its data now spans its positive values; in 44.x it fell back to `[1, 10]`.
- A horizontal chart with a log value axis and no `domain.x` now draws; in 44.x its domain included 0 and nothing drew. A press on a `HorizontalStackedBar` on a log value axis reports the segment under the finger as `yIndex`; in 44.x it read the axis as linear and could name a later segment.
- A single value on a log axis spans a decade either side of it and keeps its sign, on x as on y. In 44.x a single x value spanned one unit either side.

### Bars

- **Log value axis:** `Bar`, `HorizontalBar`, `BarGroup` and `HorizontalBarGroup` on a log value axis draw from the plot edge on the domain-minimum side. In 44.x they drew nothing, because 0 has no place on a log scale. Stacked bars on a log axis still do not draw their first segment.
- **Inverted value domain:** with a value domain such as `domain={{ y: [25, -5] }}`, rounded corners go on the value end of every bar mark, stacked segments included. 44.x rounded the baseline end there.
- **Inline props:** an inline `roundedCorners` object, and inline `points` and `colors` on `StackedBar` and `HorizontalStackedBar`, no longer rebuild bar paths or restart their animation on every render.
- **Labels:** `Bar` and `HorizontalBar` draw their labels over their bars. A label inside its bar (a `"bottom"` label, or a `"top"` label on a negative bar) was hidden in 44.x; give it a `color` that contrasts with the bar. `"left"` and `"right"` labels on `Bar` center their text on the bar's middle, halfway between the value end and the bar's base (held inside the plot), as on `HorizontalBar`. In 44.x the text's baseline sat on a middle taken between the value end and the plot bottom, plus half the plot's distance from the top of the canvas. On every chart the text moves down a third of its font size, because it is now centered on the middle. The middle itself moves on charts whose plot starts below the top of the canvas (for example with `padding.top`), and on charts whose bars do not start at the plot bottom (a value domain that crosses 0 or lies below 0, or an inverted domain).
- **Later y axis:** see [Bars on a later y axis start at that axis's 0](#bars-on-a-later-y-axis-start-at-that-axiss-0).
- **Repeated labels:** `StackedBar` and `HorizontalStackedBar` stack each row of `data` on its own. In 44.x two rows with the same label merged into one stack, so their segments were drawn at the wrong heights.

### Areas

- `StackedArea` applies `connectMissingData`. A missing value between two present values of a layer takes the value on the straight line between them, and the layers above sit on it. 44.x ignored the prop. To restore the 44.x result, remove the prop.
- `StackedArea` stacks correctly across missing values: a missing value in a lower layer adds no height, so the layers above no longer jump to the top of the chart.
- An inline `areaOptions` function, and inline `points` and `colors` arrays, no longer rebuild the `StackedArea` paths or restart their animation on every render.
- `StackedArea` adds the layers' values, so stacks are right on a log or other nonlinear y scale. On a linear scale with `y0` at the value 0, nothing changes. Points you build in canvas coordinates still stack by height.
- `AreaRange` breaks cleanly where either edge has no value. In 44.x a gap in one edge filled the chart above the band. Its lower edge now follows the curve as an area's baseline does, so a band with a step or smooth `curveType` draws differently from 44.x.

### Press

- `yIndex` on vertical stacked bars is read through the y scale, so it is right with top padding, a domain that does not start at 0, negative segments or a log y axis. A press above or below every segment reports −1, as on horizontal stacked bars.
- For the keys `yIndex` counts, see [`yIndex` counts every key in `yKeys`](#yindex-counts-every-key-in-ykeys).
- On a vertical chart with several `yAxis` entries, the press reads the stack for `yIndex` on the axis that places the first key in `yKeys`, in that axis's units, and stacks only the keys that axis places. `yIndex` is still the index in `yKeys`. In 44.x the press read the stack on the first axis and stacked keys from every axis, so a press on a `StackedBar` on a second axis could name the wrong segment.
- A press stays active while `data` changes and re-reads the point under the finger. `isActive` can no longer stay `true` after a finger lifts or is cancelled before activation.
- With several press states, each finger keeps its state while it is down.
- `ref.actions.handleTouch` (now `selectAt`) and `actionsRef` act on the current chart after a re-render, not on the first render's data.
- Hit testing is unchanged unless you opt in: `chartPressConfig.hitMode` defaults to `"category"`, where a tap selects the nearest category. For taps that can miss, set `tap: { target: "lane" }` (a tap between bars misses) or `tap: { target: "mark" }` (a tap must land on the drawn mark, so a tap above a short bar misses). See [Hit modes](./cartesian/chart-gestures.mdx#hit-modes).

### Axes and layout

- Two or more `yAxis` entries on the same side stack outward instead of overlapping.
- A later linear y axis can label round values and pick its own domain; see [A later y axis labels round values](#a-later-y-axis-labels-round-values).
- A secondary y axis reserves a label column for the labels it draws, which can change the plot width on dual-axis charts, and its labels print without float noise (`5.6`, not `5.6000000000000005`).
- Under a y `viewport`, inset and top x labels sit at the plot edge, and an x `title` sits past rotated outset labels.
- On a horizontal chart, a built-in category label shows while its category is inside the plot, and it stays inside the plot, as x labels do. If that brings an edge label within 4 px of the next label, it is hidden. In 44.x a label on or near the top edge was hidden, for example the first category without `domainPadding.top`. A label on the bottom edge hung half below the plot, or was hidden when it had two or more lines. Labels from a `labelRenderer` are unchanged.
- Axes keep the measured width of each label and title line per font object, so a data change with the same labels measures none again. A new font object, a new font size or a new label text is measured. A font changed in place by a setter other than `setSize` (for example `setTypeface`) keeps its old widths, so labels can overlap or get the wrong space. Pass a new font object instead.

### Pie

- `Pie.Slice animate` tweens each slice's angles and radii instead of morphing paths that snapped halfway. Slices match by index: a new one grows in, a removed one disappears at once. Labels still jump.
- A single value over a partial `circleSweepDegrees` (a gauge) draws a partial arc instead of an inverted full circle, a lone full circle draws at any start angle, and data summing to zero gets empty slices instead of `NaN` angles.
- Slice paths no longer rebuild, and slice animations no longer restart, on every parent render while `data` keeps its identity.
- The `Pie.Slice` `label` prop draws the slice's label. In 44.x it was ignored, and only a `Pie.Label` child drew a label. A `Pie.Label` child still replaces the prop.

### Smaller fixes

- The `points` render argument is enumerable: `Object.keys(points)` lists the `yKeys`.
- A `NaN` or infinite y value is a gap and no longer makes the y domain fall back to the empty-data domain, which drew the valid values outside the plot.
- `BarGroup` accepts one `BarGroup.Bar` child and conditional children. Its type took only an array of elements; it now takes the same children as `HorizontalBarGroup`.
- When new data arrives during an `animate` animation, the next animation starts from the path on screen. It no longer jumps to the old target first.
- `monotoneX` lines and areas with a repeated point animate instead of snapping. Their paths have one command per point, so saved SVG strings of such paths change.
- Axis grid lines span the whole plot. Before, with a static `viewport` that reached past the data, they stopped where the data stopped.
- `dist` uses the automatic JSX runtime, so tools that load `dist` without a JSX transform (webpack, Vite, Node) can parse it. Metro apps load `src` and are unaffected.

## Deprecations

| Deprecated                                                                                                                 | Use instead                                   | Removal        |
| -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------- |
| `handleTouch`                                                                                                              | `selectAt`                                    | a future major |
| `Scale` type                                                                                                               | `ChartScale`                                  | a future major |
| `usePrevious`                                                                                                              | your own copy (see below)                     | v46            |
| `axisOptions.axisScales` (`xAxisScale`, `yAxisScale`)                                                                      | `xAxis.scale`, `yAxis[i].scale`               | a future major |
| `ChartTransformState` `origin` and `offset` (no longer written)                                                            | `state.matrix`, `state.window`                | a future major |
| `actionsRef` on `CartesianChart` (before v43; a shared-value `actionsRef` is still the way to call actions from a worklet) | `ref` (`ref.actions`)                         | unchanged      |
| `axisOptions` (before v43)                                                                                                 | `xAxis`, `yAxis`, `frame`                     | unchanged      |
| `gestureLongPressDelay` (before v43)                                                                                       | `chartPressConfig.pan.activateAfterLongPress` | unchanged      |

`usePrevious` reads a ref during render, against the Rules of React. If you need it, copy the hook into your app as it is. Or keep the previous value in state and update it during render when the value changes. This version differs: it returns `undefined` until the value first changes, then the value before the last change, where `usePrevious` returns the current value on the first render and the previous render's value after that:

```tsx
function usePreviousValue<T>(value: T): T | undefined {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState<T | undefined>(undefined);
  if (!Object.is(value, current)) {
    setPrevious(current);
    setCurrent(value);
  }
  return previous;
}
```

Replacing `axisScales`:

```tsx
// 44.x (still works in v45, deprecated)
<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  axisOptions={{ axisScales: { xAxisScale: "linear", yAxisScale: "log" } }}
>
  {/* … */}
</CartesianChart>

// v45
<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  xAxis={{ scale: "linear" }}
  yAxis={[{ scale: "log" }]}
  frame={{}}
>
  {/* … */}
</CartesianChart>
```

A per-axis `scale` takes precedence over `axisScales` when both are set. A chart with `axisOptions` draws the x axis, the y axis and the frame. A chart without it draws only the parts that have a prop, so the v45 example sets `frame={{}}`. A chart with `xAxis` ignores the other `axisOptions` keys for x, and a chart with `yAxis` ignores them for y. Only `axisScales` still applies. Before you remove `axisOptions`, move each of its keys to `xAxis`, `yAxis` or `frame`. Some keys reach more than one part: a single `lineColor` or `lineWidth` also styles the frame, and `axisSide.y` also sets `xAxis.yAxisSide`.

## New features

Charts that do not use these render as before.

**Scales and axes**

- `xAxis.scale`: `"linear" | "log" | "time" | "utc"` (type `XAxisScaleType`), and `yAxis[i].scale`: `"linear" | "log"`. See [Scale types](./cartesian/cartesian-chart.md#scale-types).
- Time scales: `"utc"` (recommended) and `"time"` place `Date` or epoch-millisecond x values by time with calendar ticks. `domain.x`, `viewport.x`, `xAxis.tickValues` and `transformConfig.panBounds.x` accept `Date`s. See [Time scales](./cartesian/cartesian-chart.md#time-scales).
- Custom scale factories: `scale: () => scaleSqrt()`, `() => scaleSymlog()` or `() => scaleLog().base(2)` on `xAxis` and `yAxis[i]`. See [Custom scales](./cartesian/cartesian-chart.md#custom-scales).
- Tick marks (`tickLength`, `tickPosition`, `tickWidth`, `tickColor`) and `yAxis[i].labelWidth` for a fixed label column. See [Tick marks](./cartesian/cartesian-chart.md#tick-marks).

**Pan and zoom** (see [Pan/Zoom](./pan-zoom.mdx))

- `transformConfig.panBounds` (data units or `"data"`), `transformConfig.zoomLimits` (`min` and `max` per axis, in `zoomLimits.x` and `zoomLimits.y`), and `overscroll: "clamp"` (the default) or `"rubberBand"`.
- `transformConfig.momentum` and `transformConfig.snap`.
- `setViewport(window, { animate })` and `resetViewport()` on `ref.actions` and `actionsRef`; `resetViewport()` on `PolarChart`'s `ref.actions` and `actionsRef`. `setViewport` takes data units and accepts a `Date` on `x`.
- `transformConfig.geometry: "fixed"` keeps strokes, point and corner radii and bar labels in screen pixels while you zoom.
- `PolarChart` `transformConfig` with `zoomLimits`, `panBounds: "canvas"`, momentum and overscroll.
- `useChartFollowState({ span, delay })` for streaming data: the view follows the newest x on the UI thread, and a pan or a pinch pauses it. It replaces sliding `viewport.x` with each sample. See [Streaming data](./pan-zoom.mdx#streaming-data).

**Selection and hit testing** (see [Selection](./cartesian/chart-gestures.mdx#selection))

- `isSelected` on press states; `useChartPressState(init, { initialSelectedIndex, onSelectionChange })`, and the same options on `usePolarPressState`.
- `select(state, index)`, `selectAt(state, x, y)` and `clearSelection(state)` on the actions handle.
- `chartPressConfig.tap`, `selectOnRelease` and `hover` on `CartesianChart` and `PolarChart`.
- `chartPressConfig.hitMode`: `"category"` (the default) or `"nearest"`, and `chartPressConfig.tap.target`: `"lane"` or `"mark"`. Types `ChartHitMode` and `ChartTapTarget`. A tap selection keeps the stacked bar segment, or in `"nearest"` the series, under the tap as `yIndex`. See [Hit modes](./cartesian/chart-gestures.mdx#hit-modes).

**Bars**

- `categoryLayout="band"` on `CartesianChart`: whole bars at the ends. `getBarWidth` keeps point layout; `useBarWidth` follows the band.
- `baseline` on `Bar`, `HorizontalBar`, `BarGroup` and `HorizontalBarGroup`, and on the two bar path hooks.
- `formatLabel(value, context)` with `BarLabelContext`, and `labels` on `BarGroup.Bar` and `HorizontalBarGroup.Bar`.
- `lowerPoints` on `Bar` and `HorizontalBar` for range bars.
- `minBarLength` (px) on the four non-stacked bar marks.
- `binData(values, options?)` for histograms. See [Histogram](./cartesian/guides/histogram.md).
- `BarGroup.Bar` takes `blendMode`, `opacity` and `antiAlias`, as `HorizontalBarGroup.Bar` does.

**Areas**

- `useStackedAreaPaths` takes `connectMissingData`, as `StackedArea` does.

**Polar and pie**

- Press and scrub on `PolarChart`: `usePolarPressState()`, `chartPressState`, `chartPressConfig`, `customGestures` and `gestureHandlerConfig`. Angles are degrees, 0 at 3 o'clock, clockwise.
- `usePolarChartContext()` returns `{ canvasSize }`.
- `Pie.Chart` `padAngle` (degrees) and `cornerRadius` (px).
- `PolarChart` `ref` with `{ canvas, actions }` (type `PolarChartRef`), as on `CartesianChart`; `actionsRef` stays for worklets.
- `PieSliceData.index`: the slice's index in `data`, to compare with `matchedIndex`.

**Type exports**

`CartesianChartProps`, `ChartTransformConfig`, `PolarChartProps`, `ChartTransformState`, `ChartPressStateInit`, `ChartPressStateOptions`, `ViewportMoveOptions`, `AxisScaleType`, `XAxisConfig`, `YAxisConfig`, `FrameConfig`, `PanTransformGestureConfig`, `PinchTransformGestureConfig`, `AxisTickPosition`, `ViewportInput`, `XAxisScaleType`, `ChartScale`, `ChartScaleFactory`, `BarLabelConfig`, `BarLabelContext`, `BinDataOptions`, `HistogramBin`, `PolarPressState`, `PolarActionsHandle`, `PolarActionsRef`, `PolarChartRef`, `PolarChartContextValue`, `ChartHitMode`, `ChartTapTarget`, `ChartFollow`, `ChartFollowConfig`, `AreaRangePointsArray`, `StackedAreaPath`, `UseStackedAreaPathsArgs`, `CustomizablePathProps`, `PieSliceAngularInsetData`, `PieLabelRenderArgs`, `PathAnimationConfig`, `AxisLabelPosition`, `InputFieldType`, `GestureHandlerConfig`, `ChartTransformStateConfig` and `ChartPressX`.

## Peer dependencies

Raised from 44.x ([Peer dependency floors are raised](#peer-dependency-floors-are-raised)):

| Peer                           | Range             |
| ------------------------------ | ----------------- |
| `react`                        | `>=19.0`          |
| `react-native`                 | `>=0.86`          |
| `react-native-gesture-handler` | `>=2.32.0 <4.0.0` |
| `react-native-reanimated`      | `>=4.5.0 <5.0.0`  |
| `react-native-skia`            | `>=2.15.5 <3.0.0` |
| `react-native-worklets`        | `>=0.10.0`        |

Runtime dependencies are unchanged from 44.0.0: `d3-scale` only.
