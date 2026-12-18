import Link from "next/link";
import { Button, NoResultsArt, SystemPage } from "@rensaar/ui";
import { messages } from "@/lib/messages";

const m = messages.projects.edit;

// Another organisation's project is not found either: the API answers 404.
export default function SiteNotFound() {
  return (
    <SystemPage
      code={messages.states.notFoundCode}
      art={<NoResultsArt />}
      title={m.notFound}
      actions={
        <Button asChild variant="primary">
          <Link href="/projects">{m.backToProjects}</Link>
        </Button>
      }
      className="min-h-full"
    >
      {m.notFoundDetail}
    </SystemPage>
  );
}
