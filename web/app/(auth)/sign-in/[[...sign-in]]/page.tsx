import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.signIn.title };

// Clerk's SignIn component, with the library's look (lib/clerk.ts). It owns the
// steps under /sign-in, such as email verification and choosing an
// organisation.
export default function SignInPage() {
  return <AuthForm kind="signIn" />;
}
