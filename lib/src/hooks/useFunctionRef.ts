import * as React from "react";

export const useFunctionRef = <Fn extends (...args: never[]) => unknown>(
  fn?: Fn,
) => {
  const fnRef = React.useRef(fn);
  React.useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  return fnRef;
};
