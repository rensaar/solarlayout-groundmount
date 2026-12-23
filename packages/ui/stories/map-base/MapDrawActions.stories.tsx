import type { ComponentProps } from "react";
import { Info } from "lucide-react";
import { expect, fn, userEvent, within } from "storybook/test";
import { MapDrawActions, MapMessage } from "../../src/map-base";
import preview from "../../.storybook/preview";
import { atMobile } from "../viewports";
import { words } from "../words";

const { draw, hideMessage } = words.edit;
const { area } = draw;

/** The map's surface, with the message for the drawing. */
function Example({
  problem = false,
  ...props
}: ComponentProps<typeof MapDrawActions> & { problem?: boolean }) {
  return (
    <div className="@container/map relative h-dvh bg-map-ground map-surface">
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

/** At the map's foot. */
export const ReadyToFinish = meta.story({
  tags: ["in-dark"],
  render: (args) => <Example {...args} />,
});

/** A drawing with a problem cannot be finished, only put right. */
export const WithAProblem = meta.story({
  args: {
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

export const OnAPhone = meta.story({
  globals: atMobile,
  tags: ["!test"],
  render: (args) => <Example {...args} />,
});
