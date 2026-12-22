import type { ComponentProps } from "react";
import { Info } from "lucide-react";
import { expect, fn, userEvent, within } from "storybook/test";
import { MapDrawActions, MapMessage } from "../../src/map-base";
import preview from "../../.storybook/preview";
import { atMobile } from "../viewports";
import { words } from "../words";

const { draw, hideMessage } = words.edit;
const { area } = draw;

/** The map's surface, with the last corner of a drawing and its message. */
function Example({
  problem = false,
  ...props
}: ComponentProps<typeof MapDrawActions> & { problem?: boolean }) {
  const { beside } = props;
  return (
    <div className="@container/map relative h-dvh bg-map-ground map-surface">
      {beside ? (
        <span
          className="absolute size-2 -translate-1/2 border border-map-casing bg-map-selection"
          // Where the last corner is.
          style={{ left: beside.corner.x, top: beside.corner.y }}
        />
      ) : null}
      <MapMessage
        text={problem ? area.crossesItself : area.nextOrFinish}
        problem={problem}
        icon={Info}
        closeLabel={hideMessage}
        onClose={() => undefined}
      />
      <MapDrawActions {...props} />
    </div>
  );
}

/** The buttons for what is being drawn. */
const meta = preview.meta({
  title: "Map/Drawing buttons",
  component: MapDrawActions,
  args: {
    label: draw.label,
    primary: { label: area.finish, onClick: fn() },
    others: [{ label: area.removeLast, onClick: fn() }],
  },
});

/** With a mouse, beside the last corner and away from the drawing. */
export const Beside = meta.story({
  tags: ["in-dark"],
  args: { beside: { corner: { x: 500, y: 320 }, centre: { x: 400, y: 280 } } },
  render: (args) => <Example {...args} />,
});

/** At the map's edge they go to a side where they fit. */
export const AtTheEdge = meta.story({
  args: { beside: { corner: { x: 40, y: 320 }, centre: { x: 200, y: 330 } } },
  render: (args) => <Example {...args} />,
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole("group", {
      name: draw.label,
    });
    const box = group.getBoundingClientRect();
    await expect(box.left).toBeGreaterThan(0);
    // The corner stays in sight.
    await expect(box.top > 320 || box.bottom < 320).toBe(true);
  },
});

/** A drawing with a problem cannot be finished, only put right. */
export const WithAProblem = meta.story({
  args: {
    beside: { corner: { x: 500, y: 320 }, centre: { x: 400, y: 280 } },
    primary: { label: area.finish, onClick: fn(), disabled: true },
  },
  render: (args) => <Example {...args} problem />,
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("button", { name: area.finish })).toBeDisabled();
    await userEvent.click(c.getByRole("button", { name: area.removeLast }));
    await expect(args.others[0]?.onClick).toHaveBeenCalledOnce();
  },
});

/** On touch they are at the map's foot. */
export const OnTouch = meta.story({
  render: (args) => <Example {...args} />,
});

export const OnAPhone = meta.story({
  globals: atMobile,
  tags: ["!test"],
  render: (args) => <Example {...args} />,
});
