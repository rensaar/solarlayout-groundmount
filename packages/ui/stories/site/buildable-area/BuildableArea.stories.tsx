import { fn } from "storybook/test";
import preview from "../../../.storybook/preview";
import { BuildableArea } from "../../../src/site/buildable-area";
import { words } from "../../words";

const meta = preview.meta({
  title: "Site/Buildable area",
  component: BuildableArea,
  tags: ["!test"],
  args: {
    words,
    area: 2_512_000,
    shown: false,
    onShownChange: fn(),
    className: "w-canvas-panel-width max-w-full p-4",
  },
});

export const Known = meta.story();

/** While it is worked out again, the old figure is gone. */
export const Updating = meta.story({ args: { area: "updating", shown: true } });

/** Something still stops the draft from being saved. */
export const NotReady = meta.story({ args: { area: "notReady" } });

export const Failed = meta.story({ args: { area: "failed" } });
