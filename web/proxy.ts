import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Public first: the home, build and sign-in pages are open; the signed-in app
// needs a session. The backend checks the session token again on every API
// request (ADR 027); this only keeps signed-out people out of app pages.
const isAppRoute = createRouteMatcher([
  "/account(.*)",
  "/projects(.*)",
  "/equipment(.*)",
  "/no-access",
]);

// The staff admin console (ADR 013). The staff claim comes from the session
// token; the admin API under /v1/admin checks it again on every request, so
// this gate decides only which page a person sees.
const isAdminRoute = createRouteMatcher(["/admin(.*)"]);
const STAFF = "staff_admin";

export default clerkMiddleware(
  async (auth, request) => {
    if (isAppRoute(request)) await auth.protect();
    if (isAdminRoute(request)) {
      await auth.protect();
      const { sessionClaims } = await auth();
      if (sessionClaims?.platformRole !== STAFF)
        // Signed in, but not staff: a page that says so, with a 403.
        return NextResponse.rewrite(new URL("/no-access", request.url), {
          status: 403,
        });
    }
  },
  // Signed-out people go to this app's sign-in page, not Clerk's hosted one.
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    // Every page, but not Next.js internals or static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
