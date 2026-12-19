import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@rensaar/ui";
import { SiteBoundaryArt } from "@solarlayout/ui/site/site-boundary-art";
import { MessagePage } from "@/components/page";
import { messages } from "@/lib/messages";

const a = messages.admin;

export const metadata: Metadata = { title: a.noAccess };

// proxy.ts shows this page to a signed-in person who opens an admin console
// address without the staff claim. The bar names the place they tried to
// reach; the way back is their projects.
export default function NoAccessPage() {
  return (
    <MessagePage
      place={{ title: a.title }}
      code={a.noAccessCode}
      art={<SiteBoundaryArt />}
      title={a.noAccess}
      actions={
        <Button asChild variant="primary">
          <Link href="/projects">{messages.projects.edit.backToProjects}</Link>
        </Button>
      }
    >
      {a.noAccessDetail}
    </MessagePage>
  );
}
