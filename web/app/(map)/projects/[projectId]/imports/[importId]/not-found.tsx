import Link from "next/link";
import { Button, NoResultsArt, SystemPage } from "@rensaar/ui";
import { messages } from "@/lib/messages";

const r = messages.site.review;

// Another organisation's import, or one of another project, is not found
// either: the API answers 404 for the first, the page checks the second.
export default function ReviewNotFound() {
  return (
    <SystemPage
      code={messages.states.notFoundCode}
      art={<NoResultsArt />}
      title={r.notFound}
      actions={
        <Button asChild variant="primary">
          <Link href="/projects">{messages.projects.edit.backToProjects}</Link>
        </Button>
      }
      className="min-h-full"
    >
      {r.notFoundDetail}
    </SystemPage>
  );
}
