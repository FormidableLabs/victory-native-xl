import { describe, expect, it } from "vitest";
import { getPositionOrder } from "./getPositionOrder";

describe("getPositionOrder", () => {
  it("reads the order of the finite positions and ignores gaps", () => {
    expect(getPositionOrder([0, 1, 1, NaN, 3])).toBe("ascending");
    expect(getPositionOrder([3, Infinity, 2, 2, 0])).toBe("descending");
    expect(getPositionOrder([0, 2, 1])).toBe("unordered");
    expect(getPositionOrder([NaN, 5, NaN])).toBe("ascending");
    expect(getPositionOrder([])).toBe("ascending");
  });
});
