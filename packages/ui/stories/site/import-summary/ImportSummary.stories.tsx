import { useRef, useState } from "react";
import { Button } from "@rensaar/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, listed, plural } from "../../../src/lib/words";
import { ImportSummary } from "../../../src/site/import-summary";
import { words } from "../../words";
import {
  INSIDE,
  NOT_READY,
  NOT_SHOWN,
  OUT_OF_DATE,
  READY,
  WITH_INSIDE,
  WHOLE_FILE,
} from "./import-demo";

const { summary, confirm } = words;

const meta = preview.meta({
  title: "Site/Import summary",
  component: ImportSummary,
  args: {
    words,
    shapes: WHOLE_FILE,
    readiness: NOT_READY,
    notShown: NOT_SHOWN,
    onFilter: fn(),
    onShowRemoved: fn(),
    onDiscard: fn(),
    className: "w-canvas-panel-width",
  },
});

const linesOf = (root: HTMLElement, name: string) =>
  within(within(root).getByRole("group", { name }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

/** What the draft holds, all open. Each line leads to the shapes it is about. */
export const NotReady = meta.story({
  tags: ["in-dark"],
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const defects = plural(2, summary.blocker.openDefect);
    const unmarked = plural(1_173, summary.notice.unmarked);
    const { removed } = summary.notice;
    // The design's order, whatever order the API sends.
    await expect(linesOf(canvasElement, summary.head.blockers)).toEqual([
      defects,
      plural(1, summary.blocker.unansweredMatch),
      plural(1, summary.blocker.noHeight),
    ]);
    await expect(linesOf(canvasElement, summary.head.notices)).toEqual([
      plural(2, removed) + removed.action,
      plural(1, summary.notice.lineToCheck),
      unmarked,
    ]);
    await userEvent.click(c.getByRole("button", { name: defects }));
    await expect(args.onFilter).toHaveBeenLastCalledWith("open-defect");
    await userEvent.click(c.getByRole("button", { name: unmarked }));
    await expect(args.onFilter).toHaveBeenLastCalledWith("unmarked");
    await userEvent.click(c.getByRole("button", { name: removed.action }));
    await expect(args.onShowRemoved).toHaveBeenCalledOnce();
  },
});

/** Each plot that holds unmarked shapes has a line of its own, and the others are counted apart. */
export const InsideThePlots = meta.story({
  args: {
    readiness: WITH_INSIDE,
    insidePlots: INSIDE,
    onShowInside: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const { insidePlot, unmarkedOutside } = summary.notice;
    await userEvent.click(
      c.getByRole("button", {
        name: fill(insidePlot.text, {
          plot: "Plot 1",
          shapes: listed([
            plural(375, insidePlot.areas),
            plural(1, insidePlot.lines),
          ]),
        }),
      }),
    );
    await expect(args.onShowInside).toHaveBeenLastCalledWith("plot-1");
    await userEvent.click(
      c.getByRole("button", { name: plural(21, unmarkedOutside) }),
    );
    await expect(args.onFilter).toHaveBeenLastCalledWith("unmarked-outside");
  },
});

/** Nothing is left to resolve, and nothing is worth a notice. */
export const Ready = meta.story({
  args: { readiness: READY, notShown: [] },
});

/** In the shapes panel, what is good to know and what is not shown are 1 closed line each. */
export const InThePanel = meta.story({
  args: { compact: true },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const line = c.getByText(plural(1, summary.notice.lineToCheck));
    const model = c.getByText(summary.hidden.kind.model.one.replace("# ", ""), {
      exact: false,
    });
    await expect(line).not.toBeVisible();
    await userEvent.click(
      c.getByText(summary.head.notices, { exact: false, selector: "summary" }),
    );
    await expect(line).toBeVisible();
    await expect(model).not.toBeVisible();
  },
});

/** Confirm pressed too soon: the focus comes here, and the alert says what is left. */
export const Blocked = meta.story({
  render: function Example(args) {
    const section = useRef<HTMLElement>(null);
    const [blocked, setBlocked] = useState(false);
    return (
      <div className="flex flex-col items-start gap-4">
        <ImportSummary {...args} ref={section} blocked={blocked} />
        <Button
          variant="primary"
          onClick={() => {
            setBlocked(true);
            section.current?.focus();
          }}
        >
          {words.review.confirm}
        </Button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      c.getByRole("button", { name: words.review.confirm }),
    );
    const alert = await c.findByRole("alert");
    // 2 defects, 1 match and 1 height are 4 things.
    await expect(alert).toHaveTextContent(plural(4, confirm.blocked.title));
    await expect(alert).toHaveTextContent(
      fill(confirm.blocked.body.text, {
        list: listed(linesOf(canvasElement, summary.head.blockers)),
        unmarked: plural(1_173, confirm.blocked.body.unmarked),
      }),
    );
    await expect(alert).toHaveTextContent(plural(2, confirm.removed));
    await expect(c.getByRole("region", { name: summary.label })).toHaveFocus();
  },
});

/** The site changed after the import began: only that is said, and the way on is to discard it. */
export const OutOfDate = meta.story({
  args: { readiness: OUT_OF_DATE, blocked: true },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await expect(linesOf(canvasElement, summary.head.blockers)).toEqual([
      summary.blocker.outOfDate,
    ]);
    const alert = within(c.getByRole("alert"));
    await expect(alert.getByText(confirm.outOfDate.title)).toBeVisible();
    await userEvent.click(
      alert.getByRole("button", { name: confirm.outOfDate.action }),
    );
    await expect(args.onDiscard).toHaveBeenCalledOnce();
  },
});
