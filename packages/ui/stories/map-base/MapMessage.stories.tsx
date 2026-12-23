import type { ComponentProps } from "react";
import { Info } from "lucide-react";
import { expect, fn, userEvent, within } from "storybook/test";
import { MapMessage } from "../../src/map-base";
import { fill } from "../../src/lib/words";
import preview from "../../.storybook/preview";
import { atMobile } from "../viewports";
import { words } from "../words";

const { cancel, draw, hideMessage } = words.edit;
const { area, noun } = draw;

const finish = { label: area.finish, onClick: fn(), primary: true };
const removeLast = { label: area.removeLast, onClick: fn() };
const leave = { label: cancel, onClick: fn() };

/** The map's surface. */
function Example(props: ComponentProps<typeof MapMessage>) {
  return (
    <div className="@container/map relative h-dvh bg-map-ground map-surface">
      <MapMessage {...props} />
    </div>
  );
}

/** What a person can do now on a map, with the buttons for it. */
const meta = preview.meta({
  title: "Map/Message",
  component: MapMessage,
  args: {
    text: area.nextOrFinish,
    icon: Info,
    actions: [finish, removeLast, leave],
  },
  render: (args) => <Example {...args} />,
});

export const NextStep = meta.story({ tags: ["in-dark"] });

/** With the cross on a phone it is where thumbs are, and the button that places keeps its spot. */
export const OnAPhone = meta.story({
  globals: atMobile,
  tags: ["!test"],
  args: {
    text: area.nextAtCross,
    actions: [
      { label: area.place, onClick: fn(), primary: true },
      { ...finish, primary: false },
      removeLast,
      leave,
    ],
    repeats: true,
    docked: true,
  },
});

/** The drawing cannot be finished, only put right. */
export const Problem = meta.story({
  tags: ["in-dark"],
  args: {
    text: area.crossesItself,
    problem: true,
    actions: [{ ...finish, disabled: true }, removeLast, leave],
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("alert")).toHaveTextContent(area.crossesItself);
    await expect(c.getByRole("button", { name: area.finish })).toBeDisabled();
    await userEvent.click(c.getByRole("button", { name: area.removeLast }));
    await expect(removeLast.onClick).toHaveBeenCalledOnce();
  },
});

/** Nothing is in progress, so it can be closed. */
export const Done = meta.story({
  args: {
    text: fill(draw.added, { name: "Tree 1" }),
    actions: [
      {
        label: fill(draw.another, { noun: noun.tree }),
        onClick: fn(),
        primary: true,
      },
    ],
    close: { label: hideMessage, onClose: fn() },
  },
});
