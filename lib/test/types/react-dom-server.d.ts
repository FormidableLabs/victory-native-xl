// react-dom ships without types and @types/react-dom is not a dependency.
// The hook tests render through the server renderer only.
declare module "react-dom/server" {
  import type { ReactElement } from "react";

  export function renderToStaticMarkup(element: ReactElement): string;
}
