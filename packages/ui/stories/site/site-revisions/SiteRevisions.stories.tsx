import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../.storybook/preview";
import { fill } from "../../../src/lib/words";
import {
  type SiteRevision,
  SiteRevisions,
} from "../../../src/site/site-revisions";
import { words } from "../../words";

const { revisions } = words;

const FIRST: SiteRevision = {
  number: 1,
  time: "2 Dec 2026, 09:18",
  by: "Arun Patra",
  file: {
    name: "pavagada-boundary.kml",
    type: "KML",
    size: 38_000,
    coordinateSystem: "WGS 84",
  },
};
const EDITED: SiteRevision = {
  number: 2,
  time: "10 Dec 2026, 11:05",
  by: "Kavya S.",
  editedFrom: 1,
};
const LATEST: SiteRevision = {
  number: 3,
  time: "17 Dec 2026, 14:32",
  by: "Arun Patra",
  file: {
    name: "pavagada-site-2026.kmz",
    type: "KMZ",
    size: 412_000,
    coordinateSystem: "WGS 84",
    accuracy: "±0.5 m",
    surveyed: "2 Dec 2026",
  },
};

const meta = preview.meta({
  title: "Site/Site revisions",
  component: SiteRevisions,
  args: { words, revisions: [FIRST, EDITED, LATEST], onDownload: fn() },
  render: (args) => (
    <SiteRevisions
      {...args}
      className="w-canvas-inspector-width max-w-full rounded-lg border"
    />
  ),
});

/** The newest is first and current. Only a revision that came from a file offers one. */
export const Revisions = meta.story({
  tags: ["in-dark"],
  play: async ({ args, canvasElement }) => {
    const c = within(canvasElement);
    const rows = c.getAllByRole("listitem");
    await expect(
      rows.map((row) => within(row).queryByText(revisions.current) !== null),
    ).toEqual([true, false, false]);
    await expect(rows[0]).toHaveTextContent(
      fill(revisions.title, { number: "3" }),
    );
    await expect(c.getAllByRole("button")).toHaveLength(2);
    await userEvent.click(
      c.getByRole("button", {
        name: fill(revisions.download, {
          file: "pavagada-boundary.kml",
          number: "1",
        }),
      }),
    );
    await expect(args.onDownload).toHaveBeenCalledWith(FIRST);
  },
});
