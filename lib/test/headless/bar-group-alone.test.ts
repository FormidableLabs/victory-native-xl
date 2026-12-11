import { expect, it } from "vitest";
import {
  GROUP_BAR_ALONE_COLOR,
  renderGroupBarAlone,
} from "./fixtures/groupBarAlone";
import { recordSceneGraph } from "./utils/recordSceneGraph";

it("BarGroup.Bar outside a BarGroup draws nothing", async () => {
  const scene = await recordSceneGraph(renderGroupBarAlone());

  expect(scene.paths[GROUP_BAR_ALONE_COLOR]).toBeUndefined();
});
