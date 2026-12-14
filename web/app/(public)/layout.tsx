import { AccountLinks } from "@/components/account-links";
import { PublicFrame } from "@/components/public-frame";

// Public pages: the top Nav, with the way in at its right. Sign-in and
// sign-up are the (auth) route group; the signed-in app is (app).
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return <PublicFrame links={<AccountLinks />}>{children}</PublicFrame>;
}
