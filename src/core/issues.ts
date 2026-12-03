/** A problem found in a reading or a match, shown to the organizer (messages in French). */
export interface Issue {
  code: string;
  /** "error" blocks match validation; "warning" only needs attention. */
  severity: "error" | "warning";
  message: string;
  teamIndex?: number;
  playerIndex?: number;
}
