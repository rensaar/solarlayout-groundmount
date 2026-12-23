import { Button } from "@rensaar/ui";

export interface MissingAction {
  label: string;
  onClick: () => void;
}

/** The ways to choose by hand what the import did not find, at the end of a panel. */
export function SomethingMissing({
  title,
  actions,
}: {
  title: string;
  actions: readonly MissingAction[];
}) {
  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-semibold text-strong">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {actions.map(({ label, onClick }) => (
          <Button key={label} variant="secondary" size="sm" onClick={onClick}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
