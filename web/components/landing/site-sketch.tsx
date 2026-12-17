// The public landing page is a placeholder mock. It is never a source of
// requirements. Requirements come only from docs/domain/, the ADRs, the
// architecture and GitHub issues.

import { messages } from "@/lib/messages";

/**
 * A concept drawing of a ground-mount site for the landing page: rows of PV
 * tables inside the site boundary, kept clear of a pond, a road and a power
 * line corridor. A placeholder until the product has a screen to show.
 */
export function SiteSketch() {
  return (
    <svg
      viewBox="0 0 840 360"
      role="img"
      aria-label={messages.home.sketch}
      className="block h-auto w-full bg-subtle"
    >
      <defs>
        <pattern
          id="site-sketch-tables"
          width="36"
          height="22"
          patternUnits="userSpaceOnUse"
        >
          <rect
            x="2"
            y="6"
            width="32"
            height="9"
            rx="1"
            className="fill-chart-1"
          />
        </pattern>
        <clipPath id="site-sketch-site">
          <path d="M44 34 L796 22 L812 330 L60 342 Z" />
        </clipPath>
      </defs>
      <path
        d="M44 34 L796 22 L812 330 L60 342 Z"
        className="fill-surface"
        style={{ stroke: "var(--rw-color-border-strong)" }}
        strokeWidth="1.5"
        strokeDasharray="7 5"
      />
      <rect
        width="840"
        height="360"
        fill="url(#site-sketch-tables)"
        clipPath="url(#site-sketch-site)"
      />
      {/* The power line's right of way, then the line itself. */}
      <path
        d="M520 22 L612 342"
        className="stroke-surface"
        strokeWidth="54"
        clipPath="url(#site-sketch-site)"
      />
      <path
        d="M520 22 L612 342"
        className="stroke-chart-4"
        strokeWidth="1.5"
        strokeDasharray="10 6"
      />
      <path
        d="M44 196 L812 182"
        style={{ stroke: "var(--rw-color-border-strong)" }}
        strokeWidth="9"
        clipPath="url(#site-sketch-site)"
      />
      <ellipse cx="236" cy="104" rx="86" ry="44" className="fill-surface" />
      <ellipse
        cx="236"
        cy="104"
        rx="66"
        ry="30"
        className="fill-chart-2"
        opacity="0.55"
      />
      <rect
        x="404"
        y="176"
        width="22"
        height="18"
        rx="2"
        className="fill-chart-3"
      />
    </svg>
  );
}
