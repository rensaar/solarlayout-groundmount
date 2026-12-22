// The app's own words, so that a story reads as the app does. Only the stories
// may read the app's catalog: the components get their words from the app.
import en from "../../../web/messages/en.json" with { type: "json" };

export const words = en.site;

/** The words of the projects list. */
export const projectWords = en.projects;
