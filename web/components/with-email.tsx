import { Button } from "@rensaar/ui";
import { CONTACT_EMAIL } from "@/lib/company";

/** A message, with our address in it as a link that starts an email. */
export function WithEmail({ children }: { children: string }) {
  const [before, ...after] = children.split(CONTACT_EMAIL);
  return (
    <>
      {before}
      {after.map((text, i) => (
        <span key={i}>
          <Button asChild variant="link">
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </Button>
          {text}
        </span>
      ))}
    </>
  );
}
