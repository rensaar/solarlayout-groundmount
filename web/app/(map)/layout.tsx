import { ToastProvider } from "@rensaar/ui";

// Map pages: the review of an import and a site. They take the whole window,
// with their own bar in place of the App shell's (the canvas's review and
// site artboards), so the map has the room. proxy.ts keeps signed-out people
// out, as for the rest of /projects.
export default function MapLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <main id="main" className="h-dvh">
        {children}
      </main>
    </ToastProvider>
  );
}
