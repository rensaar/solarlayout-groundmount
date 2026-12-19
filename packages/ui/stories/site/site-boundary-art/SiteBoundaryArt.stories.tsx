import { EmptyState } from "@rensaar/ui";
import preview from "../../../.storybook/preview";
import { SiteBoundaryArt } from "../../../src/site/site-boundary-art";
import { words } from "../../words";

const meta = preview.meta({
  title: "Site/Site boundary art",
  component: SiteBoundaryArt,
});

/** Above the words of an empty state, as on a project that has no site. */
export const InAnEmptyState = meta.story({
  tags: ["!test"],
  render: (args) => (
    <EmptyState
      art={<SiteBoundaryArt {...args} />}
      title={words.noSite.title}
      description={words.noSite.body}
      titleLevel={2}
    />
  ),
});
