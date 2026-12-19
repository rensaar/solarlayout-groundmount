/** The words every map shows, in the shape of the app's catalog. */
export interface MapBaseWords {
  imagery: { loading: string; failed: string; retry: string; dismiss: string };
  /** The browser can't show a map: what people can still do. */
  noMap: { title: string; body: string };
  north: { up: string; turn: string };
  /** The scale button's name, with a `{scale}` slot. */
  scale: string;
  zoom: {
    label: string;
    in: string;
    out: string;
    /** The menu's title. */
    scale: string;
    /** Show everything. */
    fit: string;
    /** Show what is selected. */
    selection: string;
  };
}

/** The words of the choice between imagery and the plain ground. */
export interface MapGroundWords {
  ground: string;
  imagery: string;
  noImagery: string;
  plain: string;
}
