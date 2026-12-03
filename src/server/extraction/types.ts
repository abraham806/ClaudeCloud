import type { Team, TournamentMode } from "@/core";

export type ImageMediaType = "image/png" | "image/jpeg" | "image/webp";

export interface ImageInput {
  mediaType: ImageMediaType;
  /** Base64 data, without the "data:" prefix. */
  base64: string;
  /** File name, for logs and reports. */
  name?: string;
}

export interface ExtractionContext {
  tournamentName: string;
  matchNumber: number;
  mode: TournamentMode;
  /** Players on the field per team. */
  teamSize: number;
}

export interface ExtractionInput {
  images: ImageInput[];
  roster: Team[];
  context: ExtractionContext;
}

export interface TokenUsage {
  inputTokens: number;
  /** Output tokens, thinking included (both are billed as output). */
  outputTokens: number;
}

/** What a provider returns: the raw JSON, never trusted as is. */
export interface ProviderOutput {
  raw: unknown;
  /** Model that actually answered (as reported by the API). */
  model: string;
  usage: TokenUsage;
}

export interface ExtractionProvider {
  /** "claude" | "gemini" | "mock" */
  readonly name: string;
  /** Requested model id. */
  readonly model: string;
  extract(input: ExtractionInput): Promise<ProviderOutput>;
}

/** Error raised by a provider, with a message for the organizer (in French). */
export class ExtractionError extends Error {
  constructor(
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ExtractionError";
  }
}
