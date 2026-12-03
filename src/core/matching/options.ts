export interface MatchingOptions {
  /** Candidates below this score are not returned by matchName. */
  minScore: number;
  /** A player counts as recognized (and votes for their team) at or above this score. */
  recognizeScore: number;
  /** At or above this score (exact or same skeleton) a match needs no confirmation. */
  sureScore: number;
  /** Two different players closer than this are ambiguous: nobody is recognized. */
  ambiguityMargin: number;
  /** Inside an identified team, an unknown name this similar to a missing player is proposed as their new name. */
  teamContextScore: number;
  /** AI name_confidence below this asks for confirmation. */
  lowConfidence: number;
  /** Below this number of readable characters, no fuzzy matching is attempted. */
  minReadableChars: number;
}

export const DEFAULT_MATCHING_OPTIONS: MatchingOptions = {
  minScore: 0.8,
  recognizeScore: 0.85,
  sureScore: 0.97,
  ambiguityMargin: 0.02,
  teamContextScore: 0.75,
  lowConfidence: 0.7,
  minReadableChars: 3,
};

export function withDefaults(options?: Partial<MatchingOptions>): MatchingOptions {
  return { ...DEFAULT_MATCHING_OPTIONS, ...options };
}
