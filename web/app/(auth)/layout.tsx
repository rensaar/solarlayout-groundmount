import { PublicFrame } from "@/components/public-frame";

// Sign-in and sign-up: the public frame with no links in the Nav. The page
// is already the way in, and the form links to the other one.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <PublicFrame>{children}</PublicFrame>;
}
