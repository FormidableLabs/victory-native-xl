import Module, { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach } from "vitest";
import {
  __animateTimings,
  __copyPathsToUI,
  __deferUI,
  __enableReactions,
  __markSharedValues,
} from "./stubs/react-native-reanimated";
import { __recordPanGestures } from "./stubs/react-native-gesture-handler";
import { skiaWeb } from "./utils/skiaInternals";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const stubsDir = path.join(__dirname, "stubs");
const require = createRequire(import.meta.url);

// Node's resolver hook is internal: @types/node does not declare it.
const originalResolveFilename: unknown = Reflect.get(
  Module,
  "_resolveFilename",
);
if (typeof originalResolveFilename !== "function") {
  throw new Error("Node has no Module._resolveFilename to redirect.");
}

Object.assign(Module, {
  _resolveFilename: function resolveFilename(
    request: string,
    parent: NodeModule | undefined,
    isMain: boolean,
    options: unknown,
  ): string {
    if (request === "react-native") {
      return path.join(stubsDir, "react-native.cjs");
    }

    return originalResolveFilename(request, parent, isMain, options);
  },
});

const canvaskitRoot = path.dirname(
  require.resolve("canvaskit-wasm/package.json"),
);

const { LoadSkiaWeb, JsiSkApi } = skiaWeb();

await LoadSkiaWeb({
  locateFile: (file) => path.join(canvaskitRoot, "bin", "full", file),
});

global.SkiaApi = JsiSkApi(global.CanvasKit);

// The stubs' test switches are module state: start every test with them off.
beforeEach(() => {
  __markSharedValues(false);
  __animateTimings(false);
  __enableReactions(false);
  __deferUI(false);
  __copyPathsToUI(false);
  __recordPanGestures(false);
});
