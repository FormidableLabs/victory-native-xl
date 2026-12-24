import type { ReactElement } from "react";
import { skiaHeadless } from "./skiaInternals";

export async function renderHeadlessToPng(
  element: ReactElement,
  width: number,
  height: number,
): Promise<Buffer> {
  const { drawOffscreen, makeOffscreenSurface } = skiaHeadless();
  const surface = makeOffscreenSurface(width, height);

  try {
    const image = await drawOffscreen(surface, element);

    try {
      return Buffer.from(await image.encodeToBytes());
    } finally {
      image.dispose();
    }
  } finally {
    surface.dispose();
  }
}
