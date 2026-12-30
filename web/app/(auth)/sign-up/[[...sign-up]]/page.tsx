import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.signUp.title };

// Clerk's SignUp component, with the library's look (lib/clerk.ts). It owns the
// steps under /sign-up, such as email verification and choosing an
// organisation.
export default function SignUpPage() {
  return <AuthForm kind="signUp" />;
}
