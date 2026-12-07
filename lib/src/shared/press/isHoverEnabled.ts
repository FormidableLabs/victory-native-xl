import { Platform } from "react-native";

/**
 * Whether the browser's primary pointer can hover (a mouse or trackpad, not
 * a finger). Unknown, as during server rendering, counts as yes.
 */
const primaryPointerHovers = (): boolean => {
  // The library build has no DOM types; on the web the browser supplies
  // `matchMedia`.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- no DOM types in the build.
  const host = globalThis as {
    matchMedia?: (query: string) => { matches: boolean };
  };
  if (typeof host.matchMedia !== "function") return true;
  return host.matchMedia("(hover: hover)").matches;
};

/**
 * `chartPressConfig.hover`, resolved: unset means on for the web when the
 * primary pointer can hover, and off elsewhere. Gesture Handler on the web
 * reports a touch as hover too, so a phone browser keeps it off.
 */
export const isHoverEnabled = (
  hover: boolean | undefined,
  os: string = Platform.OS,
): boolean => hover ?? (os === "web" && primaryPointerHovers());
