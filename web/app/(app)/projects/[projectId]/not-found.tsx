import Link from "next/link";
import { Button, NoResultsArt } from "@rensaar/ui";
import { MessagePage } from "@/components/page";
import { messages } from "@/lib/messages";

const m = messages.projects.edit;

// Another organisation's project is not found either: the API answers 404.
export default function ProjectNotFound() {
  return (
    <MessagePage
      place={{
        title: m.title,
        trail: [{ label: messages.projects.title, href: "/projects" }],
      }}
      code={messages.states.notFoundCode}
      art={<NoResultsArt />}
      title={m.notFound}
      actions={
        <Button asChild variant="primary">
          <Link href="/projects">{m.backToProjects}</Link>
        </Button>
      }
    >
      {m.notFoundDetail}
    </MessagePage>
  );
}
