import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Public first: the home, build and sign-in pages are open; the signed-in app
// needs a session. The backend checks the session token again on every API
// request (ADR 027); this only keeps signed-out people out of app pages.
const isAppRoute = createRouteMatcher(["/account(.*)", "/projects(.*)"]);

export default clerkMiddleware(
  async (auth, request) => {
    if (isAppRoute(request)) await auth.protect();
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
