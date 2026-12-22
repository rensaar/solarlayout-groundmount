"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@rensaar/ui";
import { ChevronDown, Ellipsis, FileUp, Pencil, Trash2 } from "lucide-react";
import { removeSite, startSiteEdit } from "@/components/site/actions";
import { fill } from "@/application/projects/view";
import { useLeaving } from "@/components/leaving";
import { notify } from "@/components/notices";
import type { EditTarget, SiteImportOverview } from "@/domain/site";
import { messages } from "@/lib/messages";
import { LandUpload } from "./land-upload";

const c = messages.site.change;
const r = messages.site.remove;
const d = messages.site.page.importDialog;

/** Opens Edit site, at the plot or obstacle that the person chose, if any. A retry opens the same draft. */
export function useSiteEdit(projectId: string) {
  const key = useRef(crypto.randomUUID());
  // Next.js keeps this page's state while it is hidden (Cache Components). A
  // person who comes back starts another change, so it gets a key of its own.
  useLayoutEffect(
    () => () => {
      key.current = crypto.randomUUID();
    },
    [],
  );
  const { askFirst, stay } = useLeaving();
  const [, startTransition] = useTransition();
  return (target?: EditTarget) =>
    askFirst(() =>
      startTransition(() =>
        startSiteEdit({
          projectId,
          idempotencyKey: key.current,
          target,
          // An edit opens its page; the person is still here when it gave no answer.
        }).then(stay),
      ),
    );
}

interface SiteToChange {
  project: { id: string; name: string };
  site: { id: string; version: number };
  /** How many revisions the site has. */
  revisions: number;
  /** The project's open draft. While there is one, the site can only be removed. */
  inProgress: SiteImportOverview | null;
}

/** The ways to change a project's site, in 1 menu. */
export function ChangeSite({
  limit,
  inBar = false,
  ...props
}: SiteToChange & {
  /** The largest land file, in bytes; null for a role that may not upload. */
  limit: number | null;
  /** In the bar of the site's page, where a phone has room for an icon only. */
  inBar?: boolean;
}) {
  const { project, inProgress } = props;
  const edit = useSiteEdit(project.id);
  const { askFirst, stay } = useLeaving();
  const [asking, setAsking] = useState<"replace" | "remove">();
  // Next.js keeps this page's state while it is hidden (Cache Components), and
  // an import leaves it by a redirect, mid-upload. The window closes as the
  // page hides, so a person who comes back finds the site, not a stale upload.
  useLayoutEffect(() => () => setAsking(undefined), []);
  const windowOf = (which: "replace" | "remove") => ({
    open: asking === which,
    onOpenChange: (open: boolean) => {
      setAsking(open ? which : undefined);
      if (!open) stay();
    },
  });

  // The bar offers only the way back to a review. The questions stay, for a
  // draft that someone started while 1 of them was open.
  const hasMenu = !(inBar && inProgress);

  const menu = (trigger: ReactNode) => (
    <Menu>
      <MenuTrigger asChild>{trigger}</MenuTrigger>
      <MenuContent align="end">
        {inProgress ? null : (
          <>
            <MenuItem onSelect={() => edit()}>
              <Icon icon={Pencil} />
              {c.edit}
            </MenuItem>
            {limit === null ? null : (
              <MenuItem onSelect={() => askFirst(() => setAsking("replace"))}>
                <Icon icon={FileUp} />
                {c.replace}
              </MenuItem>
            )}
            <MenuSeparator />
          </>
        )}
        <MenuItem danger onSelect={() => setAsking("remove")}>
          <Icon icon={Trash2} />
          {c.remove}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
  return (
    <>
      {hasMenu &&
        menu(
          <Button
            size={inBar ? undefined : "sm"}
            className={inBar ? "shrink-0 @max-tablet/review:hidden" : undefined}
          >
            {c.action}
            <Icon icon={ChevronDown} />
          </Button>,
        )}
      {hasMenu && inBar
        ? menu(
            <Button
              variant="ghost"
              iconOnly
              aria-label={c.action}
              className="@tablet/review:hidden"
            >
              <Icon icon={Ellipsis} />
            </Button>,
          )
        : null}
      {limit === null ? null : (
        <Dialog {...windowOf("replace")}>
          <DialogContent>
            <DialogHeader closeLabel={messages.states.close}>
              <DialogTitle>{d.title}</DialogTitle>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-4">
              <DialogDescription>{d.body}</DialogDescription>
              <LandUpload projectId={project.id} limit={limit} asked />
            </DialogBody>
            <DialogActions>
              <DialogClose asChild>
                <Button>{d.cancel}</Button>
              </DialogClose>
            </DialogActions>
          </DialogContent>
        </Dialog>
      )}
      <AskToRemove {...props} {...windowOf("remove")} />
    </>
  );
}

/** What a removal loses and keeps, and the draft that ends with the site. */
function consequences({
  revisions,
  inProgress,
}: Pick<SiteToChange, "revisions" | "inProgress">): string {
  const kept = revisions === 1 ? r.one : fill(r.many, { count: revisions });
  if (inProgress === null) return kept;
  const { file } = inProgress.source;
  const lost = file ? fill(r.discards, { file: file.name }) : r.discardsEdit;
  return `${kept} ${lost}`;
}

/**
 * Asks before a site is removed. When the site or its draft changed since the
 * page was read, the page is read again and the question stays, about what is
 * there now. Once the site is gone, its own page sends the person to the
 * project.
 */
function AskToRemove({
  project,
  site,
  open,
  onOpenChange,
  ...rest
}: SiteToChange & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pending, startTransition] = useTransition();
  const [refused, setRefused] = useState<string>();

  function show(open: boolean) {
    setRefused(undefined);
    onOpenChange(open);
  }
  function remove() {
    startTransition(async () => {
      const outcome = await removeSite({
        projectId: project.id,
        siteId: site.id,
        version: site.version,
        discards: rest.inProgress?.id,
      });
      if (!outcome) return;
      startTransition(() => {
        if (!outcome.ok) return setRefused(outcome.message);
        show(false);
        notify({ title: r.done, text: project.name });
      });
    });
  }
  return (
    <Dialog open={open} onOpenChange={show}>
      <DialogContent>
        <DialogHeader dangerIcon={Trash2} closeLabel={messages.states.close}>
          <DialogTitle>{fill(r.ask, { project: project.name })}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          {refused === undefined ? null : (
            <Alert tone="danger" role="alert" title={r.failed}>
              {refused}
            </Alert>
          )}
          <DialogDescription>{consequences(rest)}</DialogDescription>
        </DialogBody>
        <DialogActions>
          <DialogClose asChild>
            <Button>{messages.projects.form.cancel}</Button>
          </DialogClose>
          <Button variant="danger" disabled={pending} onClick={remove}>
            {pending ? r.submitting : c.remove}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
