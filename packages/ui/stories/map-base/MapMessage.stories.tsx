import { type ComponentProps, useState } from "react";
import { Info } from "lucide-react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { MapMessage } from "../../src/map-base";
import preview from "../../.storybook/preview";
import { atMobile } from "../viewports";
import { words } from "../words";

const { draw, hideMessage, showMessage } = words.edit;
const { area } = draw;

/** Keeps whether the messages are closed, as an app would. */
function Example({
  closed: closedAtFirst,
  onClose,
  ...props
}: ComponentProps<typeof MapMessage>) {
  const [closed, setClosed] = useState(closedAtFirst !== undefined);
  return (
    <div className="@container/map relative h-dvh bg-map-ground map-surface">
      <MapMessage
        {...props}
        onClose={() => {
          setClosed(true);
          onClose();
        }}
        closed={
          closed
            ? { showLabel: showMessage, onShow: () => setClosed(false) }
            : undefined
        }
      />
    </div>
  );
}

/** What a person can do next on a map. */
const meta = preview.meta({
  title: "Map/Message",
  component: MapMessage,
  args: {
    text: area.nextOrFinish,
    icon: Info,
    closeLabel: hideMessage,
    onClose: () => undefined,
  },
  render: (args) => <Example {...args} />,
});

export const NextStep = meta.story({ tags: ["in-dark"] });

/** On a narrow map it is as wide as the map, less a margin. */
export const OnAPhone = meta.story({ globals: atMobile, tags: ["!test"] });

/** It cannot be closed, as the drawing cannot be finished. */
export const Problem = meta.story({
  tags: ["in-dark"],
  args: { text: area.crossesItself, problem: true },
});

/** The person closed the messages, and a button brings them back. */
export const Closed = meta.story({
  tags: ["in-dark"],
  args: { closed: { showLabel: showMessage, onShow: () => undefined } },
});

/** Goes from step to step as a drawing does. */
function Steps() {
  const [problem, setProblem] = useState(false);
  return (
    <>
      <Example
        text={problem ? area.crossesItself : area.nextOrFinish}
        problem={problem}
        icon={Info}
        closeLabel={hideMessage}
        onClose={() => undefined}
      />
      <button
        type="button"
        className="absolute bottom-3 left-3"
        onClick={() => setProblem(!problem)}
      >
        {area.removeLast}
      </button>
    </>
  );
}

/** Closed, each step is still read out, and a problem shows until it is fixed. */
export const Closing = meta.story({
  render: () => <Steps />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const close = () => c.queryByRole("button", { name: hideMessage });
    const show = () => c.queryByRole("button", { name: showMessage });
    const change = c.getByRole("button", { name: area.removeLast });

    close()?.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(show()).toHaveFocus());
    await expect(c.getByRole("status")).toHaveTextContent(area.nextOrFinish);

    await userEvent.click(change);
    await expect(c.getByRole("alert")).toHaveTextContent(area.crossesItself);
    // Read out only, a message is 1 px wide.
    await expect(
      c.getByRole("alert").getBoundingClientRect().width,
    ).toBeGreaterThan(1);
    await expect(close()).toBeNull();
    await expect(show()).toBeNull();

    await userEvent.click(change);
    await expect(c.getByRole("alert")).toBeEmptyDOMElement();
    await expect(show()).toBeVisible();

    show()?.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(close()).toHaveFocus());
  },
});
