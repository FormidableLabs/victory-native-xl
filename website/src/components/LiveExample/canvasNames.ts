import { type RefObject, useEffect } from "react";

/**
 * Skia draws each chart into a `<canvas>` with no accessible name. This
 * names every canvas under `ref` as an image with the example's title and
 * description, including canvases that mount later (after CanvasKit loads,
 * or after Reset). The first canvas keeps the title, the name of the
 * placeholder it replaces. More charts in one example get "chart 2 of 2"
 * and so on, so no two canvases share a name.
 */
export function useCanvasNames(
  ref: RefObject<HTMLElement | null>,
  label: string,
  describedBy: string,
) {
  useEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    const name = () => {
      const canvases = root.querySelectorAll("canvas");
      canvases.forEach((canvas, index) => {
        const value =
          index === 0
            ? label
            : `${label}, chart ${index + 1} of ${canvases.length}`;
        setAttribute(canvas, "role", "img");
        setAttribute(canvas, "aria-label", value);
        setAttribute(canvas, "aria-describedby", describedBy);
      });
    };
    name();
    // Only child changes: our own attribute writes do not trigger it again.
    const observer = new MutationObserver(name);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [ref, label, describedBy]);
}

function setAttribute(element: Element, attribute: string, value: string) {
  if (element.getAttribute(attribute) !== value) {
    element.setAttribute(attribute, value);
  }
}
