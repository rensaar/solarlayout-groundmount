import Link from "next/link";
import { Button, NoResultsArt } from "@rensaar/ui";
import { MessagePage } from "@/components/page";
import { messages } from "@/lib/messages";

const s = messages.states;

// An address with a kind the catalog does not have.
export default function KindNotFound() {
  return (
    <MessagePage
      place={{ title: messages.equipment.catalogs.label }}
      code={messages.states.notFoundCode}
      art={<NoResultsArt />}
      title={s.pageNotFound}
      actions={
        <Button asChild variant="primary">
          <Link href="/projects">{messages.projects.edit.backToProjects}</Link>
        </Button>
      }
    >
      {s.pageNotFoundDetail}
    </MessagePage>
  );
}
