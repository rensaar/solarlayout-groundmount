import type { ComponentPropsWithRef, ReactNode } from "react";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import { Button, cn, Icon } from "@rensaar/ui";

export interface ReviewBarProps extends Omit<
  ComponentPropsWithRef<"header">,
  "title" | "children"
> {
  /** "Site". */
  title: string;
  /** The file or the project, in one line. */
  description?: ReactNode;
  /** Leaves the page, and changes nothing. */
  onBack: () => void;
  /** Says where Back goes and what stays: "Back to the project. The draft is kept". */
  backLabel: string;
  /** Actions of its own, such as a menu, before the main one. */
  actions?: ReactNode;
  /** The page's one main action. Without one, the page is to read only. */
  primary?: {
    label: string;
    icon?: LucideIcon;
    onClick: () => void;
  };
}

/** The bar over a map page: where it is, and what to do with the whole of it. */
export function ReviewBar({
  title,
  description,
  onBack,
  backLabel,
  actions,
  primary,
  className,
  ...props
}: ReviewBarProps) {
  return (
    <header
      className={cn(
        "flex h-topbar-height min-w-0 items-center gap-3 border-b border-default bg-surface px-3 font-sans",
        className,
      )}
      {...props}
    >
      <Button variant="ghost" iconOnly aria-label={backLabel} onClick={onBack}>
        <Icon icon={ArrowLeft} />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-md font-semibold text-strong">{title}</h1>
        {description ? (
          <p className="truncate text-xs text-muted">{description}</p>
        ) : null}
      </div>
      {actions}
      {primary ? (
        <Button
          variant="primary"
          onClick={primary.onClick}
          className="shrink-0"
        >
          {primary.icon ? <Icon icon={primary.icon} /> : null}
          {primary.label}
        </Button>
      ) : null}
    </header>
  );
}
