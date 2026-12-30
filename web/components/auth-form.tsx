"use client";

import { SignIn, SignUp, useSessionList } from "@clerk/nextjs";
import { AuthFormSkeleton } from "@/components/skeletons";

const FORMS = { signIn: SignIn, signUp: SignUp };

/**
 * Clerk's form, with its outline where Clerk leaves a gap: until its service
 * answers there is nothing, and after the right code the empty first step comes
 * back until the app opens. Clerk has the session by then, before useAuth says
 * so. The form stays mounted, as it opens the app. A session that waits for a
 * step, such as choosing an organisation, is not active and keeps the form.
 */
export function AuthForm({ kind }: { kind: keyof typeof FORMS }) {
  const { sessions } = useSessionList();
  const isDone = sessions?.some((it) => it.status === "active") ?? false;
  const Form = FORMS[kind];
  return (
    <>
      {isDone ? <AuthFormSkeleton /> : null}
      <div hidden={isDone}>
        <Form fallback={<AuthFormSkeleton />} />
      </div>
    </>
  );
}
