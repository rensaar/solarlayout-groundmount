import Link from "next/link";
import { Button, NoResultsArt } from "@rensaar/ui";
import { MessagePage } from "@/components/page";
import { messages } from "@/lib/messages";
import { ADMIN_HOME } from "@/lib/routes";

const s = messages.states;

// An address with a kind the catalog does not have.
export default function AdminKindNotFound() {
  return (
    <MessagePage
      place={{ title: messages.admin.catalogs }}
      code={messages.states.notFoundCode}
      art={<NoResultsArt />}
      title={s.pageNotFound}
      actions={
        <Button asChild variant="primary">
          <Link href={ADMIN_HOME}>{messages.admin.backToConsole}</Link>
        </Button>
      }
    >
      {s.pageNotFoundDetail}
    </MessagePage>
  );
}
