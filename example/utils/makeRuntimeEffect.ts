import { Skia, type SkRuntimeEffect } from "react-native-skia";

export function makeRuntimeEffect(source: string): SkRuntimeEffect {
  const effect = Skia.RuntimeEffect.Make(source);
  if (!effect) throw new Error("Runtime effect shader failed to compile");
  return effect;
}
