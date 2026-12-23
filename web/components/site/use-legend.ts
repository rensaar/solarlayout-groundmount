import { useSyncExternalStore } from "react";

const KEY = "solarlayout.legend-closed";
const listeners = new Set<() => void>();
/** For a browser that keeps nothing: it then lasts as long as the page. */
let closed = false;

function read() {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return closed;
  }
}

function set(next: boolean) {
  closed = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Kept above.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const open = (next: boolean) => set(!next);

/** Whether the map's legend shows its list, for a `SiteMap`. This browser remembers it. */
export function useLegend() {
  const isClosed = useSyncExternalStore(subscribe, read, () => false);
  return { legendOpen: !isClosed, onLegendOpenChange: open };
}
