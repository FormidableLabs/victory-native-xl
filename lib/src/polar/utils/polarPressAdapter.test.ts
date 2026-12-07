import { describe, expect, it } from "vitest";
import { fakeSharedValue } from "../../../test/utils/fakeSharedValue";
import type { PolarHitLayer } from "./getPolarPressHit";
import { createPolarPressAdapter } from "./polarPressAdapter";
import { DEFAULT_POLAR_PRESS_OPTIONS } from "./polarPressSelection";

// The press machine calls every adapter member from gesture callbacks and
// from runOnUI. A function reached only through an object is not
// workletized by the plugin, so each member needs its own directive;
// check-worklets does not see these.
const WORKLET = /^[^{]*\{\s*"worklet";/;

describe("press adapters", () => {
  it("marks every polar adapter member as a worklet", () => {
    // The members are only printed, not run.
    const adapter = createPolarPressAdapter({
      layers: fakeSharedValue<PolarHitLayer[]>([]),
      pressKeys: fakeSharedValue<(number | string)[]>([]),
      pressOptions: fakeSharedValue(DEFAULT_POLAR_PRESS_OPTIONS),
    });
    const members = Object.entries(adapter);
    expect(members).toHaveLength(5);
    for (const [name, member] of members) {
      expect(String(member), name).toMatch(WORKLET);
    }
  });
});
