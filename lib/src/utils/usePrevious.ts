import * as React from "react";

/**
 * Returns the value from the previous render.
 *
 * @deprecated Unused by the library since v45 and removed in v46. It reads a
 * ref during render, which breaks the Rules of React and keeps it from
 * compiling with React Compiler. Copy the hook into your app as it is, or
 * keep the previous value in state and update it during render when the
 * value changes (React's "storing information from previous renders"
 * pattern).
 */
export function usePrevious<T>(value: T) {
  const ref = React.useRef<T>(value);

  React.useEffect(() => {
    ref.current = value;
  }, [value]);

  return ref.current;
}
