import { EmptyState } from "@rensaar/ui";
import preview from "../../../.storybook/preview";
import { SiteBoundaryArt } from "../../../src/site/site-boundary-art";
import { projectWords } from "../../words";

const meta = preview.meta({
  title: "Site/Site boundary art",
  component: SiteBoundaryArt,
});

/** Above the words of an empty state, as on the projects list with no projects. */
export const InAnEmptyState = meta.story({
  tags: ["!test"],
  render: (args) => (
    <EmptyState
      art={<SiteBoundaryArt {...args} />}
      title={projectWords.emptyTitle}
      description={projectWords.emptyText}
      titleLevel={2}
    />
  ),
});
