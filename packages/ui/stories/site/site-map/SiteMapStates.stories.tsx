import { SiteMap } from "../../../src/site/site-map";
import { words } from "../../words";
import preview from "../../../.storybook/preview";
import { Example } from "./map-example";
import { STATES } from "./map-states";

/**
 * One story for each row of the design system's MapStates card, to look at.
 * They are not run as tests: no check in a story can see what the map draws,
 * and the stories in SiteMap.stories.tsx check the map's controls.
 */
const meta = preview.meta({
  title: "Site/Site map states",
  tags: ["!test"],
  component: SiteMap,
  args: {
    words,
    selectedIds: [],
    onSelectedIdsChange: () => undefined,
    className: "h-dvh",
  },
  render: (args) => <Example {...args} />,
});

export const Plot = meta.story({ args: STATES.plot });
/** Each plot keeps its own edge, and an overlap shows as a darker tint. */
export const PlotsOverlapping = meta.story({ args: STATES.plotsOverlapping });
/** What an answer for 2 plots that overlap gives. */
export const OverlapSolved = meta.story({ args: STATES.overlapSolved });
export const ObstacleArea = meta.story({ args: STATES.obstacleArea });
export const ObstacleLine = meta.story({ args: STATES.obstacleLine });
/** One line in three parts: one label and one selection, gaps not drawn. */
export const LineInParts = meta.story({ args: STATES.lineInParts });
export const ObstaclePoint = meta.story({ args: STATES.obstaclePoint });
export const Canopies = meta.story({ args: STATES.canopies });
export const NotMarked = meta.story({ args: STATES.notMarked });
export const LeftOut = meta.story({ args: STATES.leftOut });
export const Selected = meta.story({ args: STATES.selected });
export const OpenDefect = meta.story({ args: STATES.openDefect });
export const Repair = meta.story({ args: STATES.repair });
export const VoltageNotKnown = meta.story({ args: STATES.voltageNotKnown });
export const JoinedPlot = meta.story({ args: STATES.joinedPlot });
export const Added = meta.story({ args: STATES.added });
export const Removed = meta.story({ args: STATES.removed });
export const Corrected = meta.story({ args: STATES.corrected });
export const ObstacleWithAProblem = meta.story({
  args: STATES.obstacleWithAProblem,
});
export const BuildableArea = meta.story({ args: STATES.buildableArea });
