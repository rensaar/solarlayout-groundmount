import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill, plural } from "../../../src/lib/words";
import { ConfirmImportDialog } from "../../../src/site/import-summary";
import { words } from "../../words";

const { confirm, confirmImport } = words;
const FILE = "Solapur.kmz";

const meta = preview.meta({
  title: "Site/Confirm import dialog",
  component: ConfirmImportDialog,
  args: {
    words,
    open: true,
    onOpenChange: fn(),
    revision: 4,
    file: FILE,
    readiness: {
      blockers: [],
      notices: [
        { kind: "unmarked", count: 1_180 },
        { kind: "removed", count: 2 },
      ],
    },
    onConfirm: fn(),
  },
  render: function Example(args) {
    const [open, setOpen] = useState(args.open);
    return <ConfirmImportDialog {...args} open={open} onOpenChange={setOpen} />;
  },
});

const sentences = (dialog: HTMLElement) =>
  Array.from(dialog.querySelectorAll("p"), (p) => p.textContent);

/** The revision it makes, what is left out and what is removed, each a sentence of its own. */
export const LeftOutAndRemoved = meta.story({
  tags: ["in-dark"],
  play: async ({ args }) => {
    const dialog = await screen.findByRole("dialog", {
      name: confirmImport.title,
    });
    await expect(sentences(dialog)).toEqual([
      fill(confirmImport.body, { revision: "4", file: FILE }),
      plural(1_180, confirm.leftOut),
      plural(2, confirm.removed),
      confirmImport.revisionNote,
    ]);
    await userEvent.click(
      within(dialog).getByRole("button", { name: confirmImport.confirm }),
    );
    await expect(args.onConfirm).toHaveBeenCalledOnce();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  },
});

/** A draft of names and facts: no file to name, and nothing left out or removed. */
export const NoFile = meta.story({
  args: { file: undefined, readiness: { blockers: [], notices: [] } },
  play: async () => {
    const dialog = await screen.findByRole("dialog");
    await expect(sentences(dialog)).toEqual([
      fill(confirmImport.bodyNoFile, { revision: "4" }),
      confirmImport.revisionNote,
    ]);
  },
});
