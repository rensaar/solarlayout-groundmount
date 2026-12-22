import type { ComponentPropsWithRef, ReactNode } from "react";
import {
  ArrowLeft,
  Ellipsis,
  type LucideIcon,
  TriangleAlert,
} from "lucide-react";
import {
  Badge,
  Button,
  cn,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill } from "../../lib/words";
import type { ReviewBarWords } from "./words";

export interface ReviewBarProps extends Omit<
  ComponentPropsWithRef<"header">,
  "title" | "children"
> {
  words: ReviewBarWords;
  /** "Review import". */
  title: string;
  /** The file or the project, in one line. */
  description?: ReactNode;
  /** Leaves the page, and changes nothing. */
  onBack: () => void;
  /** Says where Back goes and what stays: "Back to the project. The draft is kept". */
  backLabel: string;
  /** How many things stop the confirmation. At 0 the link goes. */
  toResolve?: number;
  /** Take the person to what is left. */
  onToResolve?: () => void;
  /** The quieter action, such as Discard. */
  secondary?: {
    label: string;
    /** On phones it moves into More, under these words: "Discard import". Without them it isn't there. */
    menuLabel?: string;
    onClick: () => void;
  };
  /** Actions of its own, such as a menu, before the main one. */
  actions?: ReactNode;
  /** The page's one main action. Without one, the page is to read only. */
  primary?: {
    label: string;
    /** The label on phones: "Confirm". */
    shortLabel?: string;
    icon?: LucideIcon;
    onClick: () => void;
  };
}

/** The bar over a map page: where it is, and what to do with the whole of it. */
export function ReviewBar({
  words,
  title,
  description,
  onBack,
  backLabel,
  toResolve = 0,
  onToResolve,
  secondary,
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
      {toResolve > 0 ? (
        <button
          type="button"
          onClick={onToResolve}
          className="flex min-h-target-compact shrink-0 cursor-pointer items-center rounded-sm @max-tablet/review:hidden"
        >
          <Badge tone="warning">
            <Icon icon={TriangleAlert} size="xs" />
            {fill(words.review.toResolve, { count: formatCount(toResolve) })}
          </Badge>
        </button>
      ) : null}
      {secondary ? (
        <Button
          onClick={secondary.onClick}
          className="shrink-0 @max-tablet/review:hidden"
        >
          {secondary.label}
        </Button>
      ) : null}
      {secondary?.menuLabel ? (
        <Menu>
          <MenuTrigger asChild>
            <Button
              variant="ghost"
              iconOnly
              aria-label={words.review.more}
              className="@tablet/review:hidden"
            >
              <Icon icon={Ellipsis} />
            </Button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem onSelect={secondary.onClick}>
              {secondary.menuLabel}
            </MenuItem>
          </MenuContent>
        </Menu>
      ) : null}
      {actions}
      {primary ? (
        <Button
          variant="primary"
          onClick={primary.onClick}
          className="shrink-0"
        >
          {primary.icon ? <Icon icon={primary.icon} /> : null}
          {primary.shortLabel ? (
            <>
              <span className="@max-tablet/review:hidden">{primary.label}</span>
              <span className="@tablet/review:hidden">
                {primary.shortLabel}
              </span>
            </>
          ) : (
            primary.label
          )}
        </Button>
      ) : null}
    </header>
  );
}
