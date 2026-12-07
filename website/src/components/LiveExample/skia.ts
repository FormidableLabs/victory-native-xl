import wasmUrl from "canvaskit-wasm/bin/full/canvaskit.wasm";
import { LoadSkiaWeb } from "react-native-skia/lib/module/web/LoadSkiaWeb";

let ready: Promise<void> | undefined;

/** Loads CanvasKit once per page view; later calls share the promise. */
export function loadSkia(): Promise<void> {
  ready ??= LoadSkiaWeb({ locateFile: () => wasmUrl }).catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}
