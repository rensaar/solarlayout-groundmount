import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { Container } from "@rensaar/ui";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.signIn.title };

// Clerk's SignIn component, themed in lib/clerk.ts. It owns the steps under
// /sign-in, such as email verification and choosing an organisation.
export default function SignInPage() {
  return (
    <Container className="grid justify-items-center py-8">
      <SignIn />
    </Container>
  );
}
