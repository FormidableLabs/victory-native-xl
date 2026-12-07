import animatedPathsDataChange from "@site/examples/animated-paths/AnimatedPathsDataChange.tsx?live";

# Animated Paths

## `useAnimatedPath`

The `useAnimatedPath` hook takes a Skia `SkPath` object and an optional animation configuration, and returns a Reanimated "derived value" that will animate the path if its points change.

## Example

The example below builds a line path with `useLinePath` and animates it with `useAnimatedPath`. Press **Next week** to change the data. Pick `timing` or `spring` to change `animConfig`; the new config applies to the next data change, as a new config with the same path starts no animation.

<LiveExample
  example={animatedPathsDataChange}
  hint="Pick timing or spring, then press Next week."
  gallery="animation/data-morph"
/>

The `animate` prop of `Line`, `Area`, `Bar`, `Scatter` and the other cartesian marks takes the same config as `animConfig`.

:::info
Skia can only interpolate (and hence animate) paths with the same number of points. Therefore, animating a path will only work if the number of points stays the same.

If you e.g. add a data point to a path, don't expect the path to animate.
:::

## Arguments

`useAnimatedPath` has a function signature as follows:

```ts
useAnimatedPath(path: SkPath, animConfig?: PathAnimationConfig): SharedValue<SkPath>;
```

### `path`

An `SkPath` that is e.g. returned from `useLinePath` or `useAreaPath` that should be animated when its points change. The hook animates when it receives a new `SkPath` object, and shows the first path at once on mount. A new `animConfig` with the same path starts no animation. A new path that arrives while an animation runs starts the next animation from the path on screen, so the path goes on from where it is instead of jumping to the old target first. When the path on screen and the new path have different numbers of points or segments, Skia cannot morph between them, and the path switches half way through the animation.

### `animConfig`

The `animConfig` argument is where you specify Reanimated options for animating the path. It is optional and defaults to `{ type: "timing", duration: 300 }`. It is compared by value, so an inline object does not restart the animation. New data that arrives during an animation starts the next animation from the path on screen. It has a type of:

```ts
type PathAnimationConfig =
  | ({ type: "timing" } & WithTimingConfig)
  | ({ type: "spring" } & WithSpringConfig)
  | ({ type: "decay" } & WithDecayConfig);
```

where `WithTimingConfig`, `WithSpringConfig`, and `WithDecayConfig` are types from `react-native-reanimated`.

Find more information on the specific animation options here:

- [Timing animations.](https://docs.swmansion.com/react-native-reanimated/docs/animations/withTiming)
- [Spring animations.](https://docs.swmansion.com/react-native-reanimated/docs/animations/withSpring)
- [Decay animation.](https://docs.swmansion.com/react-native-reanimated/docs/animations/withDecay)

**Gallery examples:** [Bars grow](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/bars-grow.tsx), [Data morph](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/data-morph.tsx), [Slices sweep](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/slices-sweep.tsx). See the [Gallery](gallery.md) for more.
