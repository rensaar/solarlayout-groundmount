import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { ReviewBar, ReviewLayout } from "../../../src/site/review-layout";
import { atMobile } from "../../viewports";
import { words } from "../../words";

const { page, sheet } = words;
const DESCRIPTION = "Bhadla · revision 4 · 112.4 ha";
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
        title={page.title}
        description={DESCRIPTION}
        backLabel={page.back}
        onBack={fn()}
        primary={{ label: words.inReview.action, onClick: fn() }}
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
        id: "site",
        label: page.panels.site,
        content: <Filler>The summary</Filler>,
      },
      {
        id: "revisions",
        label: page.panels.revisions,
        count: 3,
        content: <Filler>The revisions</Filler>,
      },
    ],
    className: "h-dvh",
  },
});

/** 2 columns, or a map over a sheet, by the page's own width. */
export const Card = meta.story({ tags: ["in-dark"] });

/** The other panel is a tab away, and keeps its place out of sight. */
export const AnotherPanel = meta.story({
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const summary = c.getByText("The summary");
    await userEvent.click(
      c.getByRole("tab", { name: new RegExp(page.panels.revisions) }),
    );
    await expect(summary).not.toBeVisible();
    await expect(c.getByText("The revisions")).toBeVisible();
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
