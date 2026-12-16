/**
 * The browser editor compiles with Sucrase, without the worklets Babel
 * plugin. Code that defines its own worklets would run without their
 * closures and stop updating, so those examples stay read-only. Worklets
 * inside victory-native itself are compiled with the plugin and still work.
 */
const WORKLET_PATTERN =
  /["']worklet["']|\buse(DerivedValue|AnimatedReaction|AnimatedStyle|AnimatedProps|FrameCallback|AnimatedScrollHandler|Event|Handler|ComposedEventHandler)\b|\bGesture\.\w+\(|\b(runOnUI|scheduleOnUI)\b/;

export function canEdit(source: string): boolean {
  return !WORKLET_PATTERN.test(source);
}
