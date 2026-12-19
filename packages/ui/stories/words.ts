// The app's own words, so a story reads as the app does. Data only: the
// package's source never imports from the app.
import en from "../../../web/messages/en.json" with { type: "json" };

export const words = en.site;
