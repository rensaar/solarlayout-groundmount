import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { formatCount } from "../../../src/lib/count";
import { fill } from "../../../src/lib/words";
import { ReviewBar, ReviewLayout } from "../../../src/site/review-layout";
import { atMobile } from "../../viewports";
import { words } from "../../words";

const { review, sheet } = words;
const MAP = "The map";

const Filler = ({ children }: { children: string }) => (
  <p className="p-4 text-sm text-muted">{children}</p>
);

const meta = preview.meta({
  title: "Site/Review layout",
  component: ReviewLayout,
  subcomponents: { ReviewBar },
  args: {
    words,
    bar: (
      <ReviewBar
        words={words}
        title={review.title}
        description={fill(review.fromFile, {
          file: "Solapur.kmz",
          shapes: fill(review.shapesMany, { count: formatCount(1_284) }),
        })}
        backLabel={review.back}
        onBack={fn()}
        toResolve={3}
        onToResolve={fn()}
        secondary={{
          label: review.discard,
          menuLabel: review.discardMenu,
          onClick: fn(),
        }}
        primary={{
          label: review.confirm,
          shortLabel: review.confirmShort,
          onClick: fn(),
        }}
      />
    ),
    map: (
      <div
        role="img"
        aria-label={MAP}
        // As tall at least as a chart, as SiteMap is on its own.
        className="relative flex h-full min-h-chart-min-height items-center justify-center bg-subtle"
      >
        <Filler>The map</Filler>
      </div>
    ),
    panels: [
      {
        id: "shapes",
        label: review.shapesTab,
        count: 1_284,
        content: <Filler>The list of shapes</Filler>,
      },
    ],
    details: <Filler>The details of the selection</Filler>,
    className: "h-dvh",
  },
  render: function Page(args) {
    const [open, setOpen] = useState(args.detailsOpen);
    return (
      <ReviewLayout
        {...args}
        detailsOpen={open}
        onDetailsClose={() => {
          setOpen(false);
        }}
      />
    );
  },
});

/** 3 columns, 2, or a map over a sheet, by the page's own width. */
export const Card = meta.story({ tags: ["in-dark"] });

/** On a tablet the details take the list's place, and the button goes back to it. */
export const DetailsOnATablet = meta.story({
  args: { detailsOpen: true },
  globals: { viewport: { value: "tablet", isRotated: false } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const list = c.getByText("The list of shapes");
    await expect(list).not.toBeVisible();
    await userEvent.click(c.getByRole("button", { name: review.allShapes }));
    await expect(list).toBeVisible();
  },
});

/** Beside an open sidebar the page is narrow, however wide the window is. */
export const InANarrowColumn = meta.story({
  render: (args) => (
    <div className="h-dvh max-w-dialog-width-sm">
      <ReviewLayout {...args} className="h-full" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      await c.findByRole("tab", { name: review.details }),
    ).toBeVisible();
    await expect(c.getByRole("button", { name: review.more })).toBeVisible();
    await expect(
      c.queryByRole("button", { name: review.discard }),
    ).not.toBeInTheDocument();
  },
});

/** Dragged, the sheet stops at the nearest of its 3 heights. A press steps. */
export const DraggingTheSheet = meta.story({
  globals: atMobile,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const map = c.getByRole("img", { name: MAP });
    const height = () => map.getBoundingClientRect().height;
    const half = height();
    const grabber = await c.findByRole("button", { name: sheet.taller });
    const { bottom } = canvasElement.ownerDocument.body.getBoundingClientRect();
    const dragTo = async (y: number) => {
      const from = grabber.getBoundingClientRect();
      await userEvent.pointer([
        {
          keys: "[MouseLeft>]",
          target: grabber,
          coords: { clientX: from.x, clientY: from.y },
        },
        { target: grabber, coords: { clientX: from.x, clientY: y } },
        { keys: "[/MouseLeft]", target: grabber },
      ]);
    };
    await dragTo(bottom);
    await expect(height()).toBeGreaterThan(half);
    await dragTo(0);
    await expect(height()).toBeLessThan(half);
    await expect(height()).toBeGreaterThan(0);
    await dragTo(bottom / 2);
    await expect(height()).toBe(half);
    // Pressed, it goes up, and from the top back to half.
    await userEvent.click(grabber);
    await expect(height()).toBeLessThan(half);
    await expect(grabber).toHaveAccessibleName(sheet.shorter);
    // The map keeps to its row, or it would cover the way back down.
    const { x, y, width, height: tall } = grabber.getBoundingClientRect();
    const onTop = canvasElement.ownerDocument.elementFromPoint(
      x + width / 2,
      y + tall / 2,
    );
    await expect(grabber).toContainElement(onTop as HTMLElement);
    await userEvent.click(grabber);
    await expect(height()).toBe(half);
  },
});
