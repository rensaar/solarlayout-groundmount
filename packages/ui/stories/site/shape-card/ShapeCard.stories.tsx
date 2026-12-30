import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import { ShapeCard } from "../../../src/site/shape-card";
import { words } from "../../words";

const { card } = words;

const meta = preview.meta({
  title: "Site/Shape card",
  component: ShapeCard,
  args: {
    words,
    name: "Survey No. 118",
    about: "Area · 31.2 ha · Boundaries",
    state: card.land.chosen,
    action: { label: card.takeOut, onClick: fn() },
    onLook: fn(),
    onClose: fn(),
    className: "w-canvas-panel-width max-w-full",
  },
});

/** A plot that is ticked. */
export const Chosen = meta.story({ tags: ["!test"] });

/** Everything at once: a problem, what the name says, and more shapes under the click than it names. */
export const WithOthersUnderIt = meta.story({
  args: {
    name: "Plot near the canal, upper terrace, revised after the second survey",
    problem: card.problem.crossing,
    hint: card.hint.canal,
    state: card.land.not,
    action: { label: card.land.take, onClick: fn() },
    also: ["BP-04", "Farm road", "Village pond", "North field", "Fence"].map(
      (name, i) => ({ id: String(i), name }),
    ),
  },
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Farm road" }));
    await expect(args.onLook).toHaveBeenLastCalledWith("1");
    await expect(c.queryByRole("button", { name: "North field" })).toBeNull();
    await userEvent.click(c.getByRole("button", { name: card.close }));
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
});

/** An obstacle that is marked, with the way to its details. */
export const Obstacle = meta.story({
  tags: ["!test"],
  args: {
    name: "Canal 2",
    about: "Canal · 1,742 m · Obstacles",
    state: fill(card.obstacle.setback, { value: "9 m" }),
    action: { label: card.obstacle.out, onClick: fn() },
    link: { label: card.obstacle.details, onClick: fn() },
  },
});

/** What cannot be a plot has nothing to press. */
export const NothingToDo = meta.story({
  tags: ["!test"],
  args: {
    name: "TL 220",
    about: "Line · 2,104 m",
    hint: card.hint["transmission-line"],
    state: card.land.obstacle,
    action: undefined,
  },
});
