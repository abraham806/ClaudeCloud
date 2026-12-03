import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ExtractionWireSchema } from "@/core";
import { buildUserText, type ExtractionPrompt } from "./prompt";
import {
  ExtractionError,
  type ExtractionInput,
  type ExtractionProvider,
  type ProviderOutput,
} from "./types";

export type ClaudeEffort = "low" | "medium" | "high" | "xhigh" | "max";

export interface ClaudeProviderOptions {
  model: string;
  prompt: ExtractionPrompt;
  /** Thinking depth / token spend. Set explicitly: defaults differ between models. */
  effort?: ClaudeEffort;
  apiKey?: string;
  client?: Anthropic;
}

/** Request body for one extraction (exported for tests). */
export function buildClaudeRequest(
  input: ExtractionInput,
  opts: Pick<ClaudeProviderOptions, "model" | "prompt" | "effort">,
) {
  const content: Anthropic.ContentBlockParam[] = [];
  input.images.forEach((img, i) => {
    content.push({ type: "text", text: `[image ${i}]` });
    content.push({
      type: "image",
      source: { type: "base64", media_type: img.mediaType, data: img.base64 },
    });
  });
  content.push({
    type: "text",
    text: buildUserText(opts.prompt, input.context, input.roster, input.images.length),
  });

  return {
    model: opts.model,
    max_tokens: 16000,
    system: opts.prompt.system,
    output_config: {
      // JSON forced to the schema of the prompt (structured outputs).
      format: zodOutputFormat(ExtractionWireSchema),
      ...(opts.effort ? { effort: opts.effort } : {}),
    },
    messages: [{ role: "user" as const, content }],
  };
}

export class ClaudeProvider implements ExtractionProvider {
  readonly name = "claude";
  readonly model: string;
  private readonly client: Anthropic;

  constructor(private readonly opts: ClaudeProviderOptions) {
    this.model = opts.model;
    // Without apiKey, the SDK reads ANTHROPIC_API_KEY (server side only).
    this.client = opts.client ?? new Anthropic(opts.apiKey ? { apiKey: opts.apiKey } : {});
  }

  async extract(input: ExtractionInput): Promise<ProviderOutput> {
    let response: Anthropic.Message;
    try {
      response = await this.client.messages.create(buildClaudeRequest(input, this.opts));
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError)
        throw new ExtractionError("Clé API Anthropic invalide ou absente.", error);
      if (error instanceof Anthropic.RateLimitError)
        throw new ExtractionError(
          "Limite de requêtes Anthropic atteinte, réessayer plus tard.",
          error,
        );
      if (error instanceof Anthropic.BadRequestError)
        throw new ExtractionError(`Requête refusée par Anthropic : ${error.message}`, error);
      if (error instanceof Anthropic.APIError)
        throw new ExtractionError(
          `Erreur Anthropic ${error.status ?? ""} : ${error.message}`,
          error,
        );
      throw new ExtractionError(
        `Appel à Claude impossible (clé ANTHROPIC_API_KEY absente de .env.local ?) : ${(error as Error).message}`,
        error,
      );
    }

    if (response.stop_reason === "refusal") {
      throw new ExtractionError("Claude a refusé de traiter ces captures.", response.stop_details);
    }
    if (response.stop_reason === "max_tokens") {
      throw new ExtractionError("Réponse de Claude tronquée (trop longue).");
    }
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new ExtractionError("Réponse de Claude illisible (JSON invalide).", text);
    }
    return {
      raw,
      model: response.model,
      usage: {
        inputTokens:
          response.usage.input_tokens +
          (response.usage.cache_read_input_tokens ?? 0) +
          (response.usage.cache_creation_input_tokens ?? 0),
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
