import {
  ApiError,
  GoogleGenAI,
  createPartFromBase64,
  type GenerateContentParameters,
} from "@google/genai";
import { z } from "zod";
import { ExtractionWireSchema } from "@/core";
import { buildUserText, type ExtractionPrompt } from "./prompt";
import {
  ExtractionError,
  type ExtractionInput,
  type ExtractionProvider,
  type ProviderOutput,
} from "./types";

export interface GeminiProviderOptions {
  model: string;
  prompt: ExtractionPrompt;
  apiKey?: string;
  client?: GoogleGenAI;
}

/** JSON schema of the expected answer, without the "$schema" meta key. */
export function geminiResponseSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(ExtractionWireSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

/** Request for one extraction (exported for tests). */
export function buildGeminiRequest(
  input: ExtractionInput,
  opts: Pick<GeminiProviderOptions, "model" | "prompt">,
): GenerateContentParameters {
  const parts = input.images.flatMap((img, i) => [
    { text: `[image ${i}]` },
    createPartFromBase64(img.base64, img.mediaType),
  ]);
  parts.push({
    text: buildUserText(opts.prompt, input.context, input.roster, input.images.length),
  });
  return {
    model: opts.model,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: opts.prompt.system,
      // JSON forced to the schema of the prompt.
      responseMimeType: "application/json",
      responseJsonSchema: geminiResponseSchema(),
    },
  };
}

export class GeminiProvider implements ExtractionProvider {
  readonly name = "gemini";
  readonly model: string;
  private readonly client: GoogleGenAI;

  constructor(private readonly opts: GeminiProviderOptions) {
    this.model = opts.model;
    const apiKey = opts.apiKey ?? process.env.GEMINI_API_KEY;
    if (!opts.client && !apiKey)
      throw new ExtractionError("GEMINI_API_KEY manquante (à mettre dans .env.local).");
    this.client = opts.client ?? new GoogleGenAI({ apiKey });
  }

  async extract(input: ExtractionInput): Promise<ProviderOutput> {
    let response;
    try {
      response = await this.client.models.generateContent(buildGeminiRequest(input, this.opts));
    } catch (error) {
      if (error instanceof ApiError)
        throw new ExtractionError(`Erreur Gemini ${error.status} : ${error.message}`, error);
      throw error;
    }
    const text = response.text ?? "";
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new ExtractionError("Réponse de Gemini illisible (JSON invalide ou vide).", text);
    }
    const usage = response.usageMetadata;
    return {
      raw,
      model: response.modelVersion ?? this.model,
      usage: {
        inputTokens: usage?.promptTokenCount ?? 0,
        outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      },
    };
  }
}
