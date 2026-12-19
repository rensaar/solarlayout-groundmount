import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import { SuggestedOutlines } from "../../../src/site/suggested-outlines";
import { words } from "../../words";

const { outlines: say } = words;

const meta = preview.meta({
  title: "Site/Suggested outlines",
  component: SuggestedOutlines,
  args: {
    words,
    outlines: [
      {
        number: 1,
        folder: ["Survey", "Boundary"],
        area: "1,602.3 ha",
        joinedFrom: 24,
        accepted: false,
      },
      {
        number: 2,
        name: "North block",
        folder: ["Survey"],
        area: "661.5 ha",
        joinedFrom: 0,
        accepted: true,
      },
      {
        number: 3,
        name: "Canal side",
        folder: [],
        area: "120.4 ha",
        joinedFrom: 0,
        accepted: false,
        cannotAccept: words.review.outlineOnlyLeftOut,
      },
      {
        number: 4,
        name: "South block",
        folder: ["Survey"],
        area: "4.7 ha",
        joinedFrom: 0,
        accepted: false,
      },
    ],
    chosen: [],
    onChosenChange: fn(),
    onAccept: fn(),
    onShow: fn(),
  },
  render: function Example({ chosen: first, onChosenChange, ...args }) {
    const [chosen, setChosen] = useState<readonly number[]>(first);
    return (
      <div className="flex h-dialog-width-lg w-canvas-panel-width max-w-full">
        <SuggestedOutlines
          {...args}
          chosen={chosen}
          onChosenChange={(next) => {
            setChosen(next);
            onChosenChange(next);
          }}
          className="flex-1"
        />
      </div>
    );
  },
});

/** The largest first. One that is a plot already, or cannot be one, has no checkbox. */
export const Outlines = meta.story({
  tags: ["in-dark"],
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole("checkbox")).toHaveLength(2);
    await expect(
      c.getByRole("button", { name: say.accept.none }),
    ).toBeDisabled();

    const first = fill(say.unnamed, { number: "1" });
    for (const name of ["South block", first])
      await userEvent.click(
        c.getByRole("checkbox", { name: new RegExp(name) }),
      );
    await userEvent.click(
      c.getByRole("button", { name: plural(2, say.accept) }),
    );
    // In the list's order, whatever order they were chosen in.
    await expect(args.onAccept).toHaveBeenLastCalledWith([1, 4]);
    await userEvent.click(
      c.getByRole("button", { name: fill(say.show, { name: "North block" }) }),
    );
    await expect(args.onShow).toHaveBeenLastCalledWith(2);
  },
});
