import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  isSameElements,
  isSamePlainValue,
  useStablePlainValue,
  useStableValue,
} from "./useStableValue";

/**
 * Render `useHook` once per input, re-rendering from inside render (a
 * render-phase update keeps hook state the way a host re-render does), and
 * return what each render returned.
 */
const renderSequence = <T, R>(inputs: T[], useHook: (input: T) => R) => {
  const seen: R[] = [];
  const Host = () => {
    const [step, setStep] = useState(0);
    seen.push(useHook(inputs[step]!));
    if (step < inputs.length - 1) setStep(step + 1);
    return null;
  };
  renderToStaticMarkup(createElement(Host));
  return seen;
};

describe("useStableValue", () => {
  it("keeps the first identity for equal-valued literals", () => {
    const [a, b, c] = renderSequence(
      [{ topLeft: 5 }, { topLeft: 5 }, { topLeft: 5 }],
      (value) => useStableValue(value),
    );
    expect(b).toBe(a);
    expect(c).toBe(a);
  });

  it("returns a changed value at once and keeps it from then on", () => {
    const first = { type: "timing", duration: 300 };
    const second = { type: "timing", duration: 500 };
    const seen = renderSequence(
      [first, second, { type: "timing", duration: 500 }],
      (value) => useStableValue(value),
    );
    expect(seen).toHaveLength(3);
    expect(seen[0]).toBe(first);
    // The render that sees the change returns it, and an equal literal
    // after it keeps that identity.
    expect(seen[1]).toBe(second);
    expect(seen[2]).toBe(second);
  });

  it("uses the comparison it is given", () => {
    const p = [1, 2];
    const q = [3];
    const [a, b, c] = renderSequence(
      [
        [p, q],
        [p, q],
        [p, [3]],
      ],
      (value) => useStableValue(value, isSameElements),
    );
    expect(b).toBe(a);
    // [3] equals q by value but not by identity.
    expect(c).not.toBe(a);
  });

  it("keeps a function as a value, not an updater", () => {
    const fn = vi.fn();
    const [a] = renderSequence([fn], (value) => useStableValue(value));
    expect(a).toBe(fn);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("isSamePlainValue", () => {
  it("compares plain objects, arrays and dates by value", () => {
    expect(
      isSamePlainValue(
        { tickValues: [0, new Date(5)], domain: { y: [0, 1] } },
        { tickValues: [0, new Date(5)], domain: { y: [0, 1] } },
      ),
    ).toBe(true);
    expect(isSamePlainValue({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
    expect(isSamePlainValue({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  });

  it("compares class instances and functions by identity", () => {
    class Font {
      size = 12;
    }
    expect(isSamePlainValue({ font: new Font() }, { font: new Font() })).toBe(
      false,
    );
    expect(isSamePlainValue({ format: () => "" }, { format: () => "" })).toBe(
      false,
    );
  });
});

describe("useStablePlainValue", () => {
  it("returns a value whose only change is a function without a second pass", () => {
    const inputs = [
      { tickCount: 4, format: () => "a" },
      { tickCount: 4, format: () => "b" },
      { tickCount: 4, format: () => "c" },
    ];
    const seen = renderSequence(inputs, (value) => useStablePlainValue(value));
    expect(seen).toEqual(inputs);
    seen.forEach((value, i) => expect(value).toBe(inputs[i]));
  });

  it("stores a changed plain value and keeps it for equal literals", () => {
    const first = { tickCount: 4 };
    const second = { tickCount: 5 };
    const seen = renderSequence(
      [first, { tickCount: 4 }, second, { tickCount: 5 }],
      (value) => useStablePlainValue(value),
    );
    expect(seen[1]).toBe(first);
    expect(seen.at(-1)).toBe(second);
  });
});
