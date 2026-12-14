import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { Container } from "@rensaar/ui";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.signUp.title };

// Clerk's SignUp component, themed in lib/clerk.ts. It owns the steps under
// /sign-up, such as email verification and choosing an organisation.
export default function SignUpPage() {
  return (
    <Container className="grid justify-items-center py-8">
      <SignUp />
    </Container>
  );
}
