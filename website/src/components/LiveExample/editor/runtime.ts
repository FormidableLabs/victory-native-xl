/**
 * Runs edited example code in the browser. Loaded only after CanvasKit is
 * ready, when a reader presses Edit.
 *
 * Sucrase strips the types, compiles JSX and turns imports into `require`
 * calls, which this file answers with the page's own modules. It does not
 * run the worklets Babel plugin, so examples whose own code defines
 * worklets are not editable (see `canEdit`).
 */
import type { ComponentType } from "react";
import * as React from "react";
import * as ReactJsxRuntime from "react/jsx-runtime";
import * as ReactNative from "react-native";
import * as GestureHandler from "react-native-gesture-handler";
import * as Reanimated from "react-native-reanimated";
import * as Skia from "react-native-skia";
import * as Worklets from "react-native-worklets";
import { transform } from "sucrase";
import * as VictoryNative from "victory-native";
import inter from "@site/examples/assets/inter-medium.ttf";

const modules: Record<string, unknown> = {
  react: React,
  "react/jsx-runtime": ReactJsxRuntime,
  "react-native": ReactNative,
  "react-native-gesture-handler": GestureHandler,
  "react-native-reanimated": Reanimated,
  "react-native-skia": Skia,
  "react-native-worklets": Worklets,
  "victory-native": VictoryNative,
  "../assets/inter-medium.ttf": { __esModule: true, default: inter },
};

export function compile(code: string): ComponentType {
  const { code: js } = transform(code, {
    transforms: ["typescript", "jsx", "imports"],
    jsxRuntime: "automatic",
    production: true,
  });
  const module: { exports: { default?: unknown } } = { exports: {} };
  const require = (name: string) => {
    if (name in modules) {
      return modules[name];
    }
    throw new Error(
      `The browser editor cannot import "${name}". It can import ${Object.keys(
        modules,
      )
        .filter((key) => key !== "react/jsx-runtime")
        .join(", ")}.`,
    );
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function("require", "module", "exports", js)(
    require,
    module,
    module.exports,
  );
  const Component = module.exports.default;
  if (typeof Component !== "function") {
    throw new Error("The example must export its component as the default.");
  }
  // Compiled from the editor: a function cannot be proved a component here,
  // and React reports a non-component when it renders.
  return Component as ComponentType;
}
