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
    // A link click fetches its page in the background, where Clerk cannot
    // repair an ended token: that takes a page load. This answer makes Next.js
    // load the page in full, so the person reaches it. A person with no session
    // is then led to sign-in, and back to the page they chose.
    if (
      (isAppRoute(request) || isAdminRoute(request)) &&
      request.method === "GET" &&
      request.headers.get("sec-fetch-dest") === "empty" &&
      !(await auth()).userId
    )
      return new NextResponse(null, { status: 401 });
    if (isAppRoute(request)) await auth.protect();
    if (isAdminRoute(request)) {
      await auth.protect();
      const { sessionClaims } = await auth();
      if (sessionClaims?.platformRole !== STAFF)
        // Signed in, but not staff: a page that says so, at the same address.
        return NextResponse.rewrite(new URL("/no-access", request.url));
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
