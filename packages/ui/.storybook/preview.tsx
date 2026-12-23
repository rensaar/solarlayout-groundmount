import { definePreview } from "@storybook/react-vite";
import addonA11y from "@storybook/addon-a11y";
import "../stories/styles.css";

/** The 3 widths every screen is checked at (web/CLAUDE.md). */
const viewports = {
  mobile: {
    name: "Mobile 360",
    styles: { width: "360px", height: "780px" },
    type: "mobile",
  },
  tablet: {
    name: "Tablet 768",
    styles: { width: "768px", height: "1024px" },
    type: "tablet",
  },
  sidewaysTablet: {
    name: "Map on a sideways tablet 704",
    styles: { width: "704px", height: "704px" },
    type: "tablet",
  },
  sidewaysPhone: {
    name: "Phone on its side 720",
    styles: { width: "720px", height: "360px" },
    type: "mobile",
  },
  desktop: {
    name: "Desktop 1280",
    styles: { width: "1280px", height: "900px" },
    type: "desktop",
  },
} as const;

export default definePreview({
  addons: [addonA11y()],
  globalTypes: {
    theme: {
      description: "The theme (data-theme on <html>)",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light" },
  parameters: {
    viewport: { options: viewports },
    // axe runs on every story that is a test. A violation fails it.
    a11y: { test: "error" },
    layout: "fullscreen",
  },
  decorators: [
    (Story, context) => {
      // As in the app: the theme is an attribute on <html>, nothing else.
      document.documentElement.dataset.theme =
        context.globals.theme === "dark" ? "dark" : "light";
      return (
        <div className="bg-default font-sans text-md text-default">
          <Story />
        </div>
      );
    },
  ],
});
