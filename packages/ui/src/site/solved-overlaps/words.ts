/** The part of the app's catalog that the lines about solved overlaps show. */
export interface SolvedOverlapWords {
  wizard: {
    check: { repairs: { see: string; hide: string } };
    overlap: {
      change: string;
      /** The button's name: which line it is about. */
      changeOne: string;
    };
  };
}
