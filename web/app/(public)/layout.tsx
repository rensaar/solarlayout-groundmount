import { AccountLink, SignUpButton } from "@/components/account-links";
import { PublicFrame } from "@/components/public-frame";

// Public pages: the site bar, with the way in at its right. Sign-in and
// sign-up are the (auth) route group; the signed-in app is (app).
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <PublicFrame links={<AccountLink />} action={<SignUpButton />}>
      {children}
    </PublicFrame>
  );
}
