declare module "*?raw" {
  const source: string;
  export default source;
}

declare module "*.wasm" {
  const url: string;
  export default url;
}

declare module "*?live" {
  import type { LiveExampleModule } from "@site/src/components/LiveExample";
  const example: LiveExampleModule;
  export default example;
}

declare module "*.ttf" {
  const url: string;
  export default url;
}
