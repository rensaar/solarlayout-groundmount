/** The part of the app's catalog that the site's revisions show. */
export interface SiteRevisionsWords {
  revisions: {
    label: string;
    title: string;
    current: string;
    downloadTip: string;
    download: string;
    /** A file's type, size and coordinate system. */
    file: string;
    accuracy: string;
    surveyed: string;
    accuracySurveyed: string;
    edited: string;
    noFile: string;
    note: string;
  };
}
