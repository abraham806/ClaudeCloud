import { validateExtraction, type ExtractionValidation } from "@/core";
import { ClaudeProvider, type ClaudeEffort } from "./claude";
import { GeminiProvider } from "./gemini";
import { loadPrompt, type ExtractionPrompt } from "./prompt";
import {
  ExtractionError,
  type ExtractionInput,
  type ExtractionProvider,
  type ProviderOutput,
} from "./types";

export * from "./types";
export { ClaudeProvider } from "./claude";
export { GeminiProvider } from "./gemini";
export { MockProvider } from "./mock";
export { loadPrompt, parsePromptFile, buildUserText, rosterForPrompt } from "./prompt";

export interface ExtractionRun {
  provider: string;
  requestedModel: string;
  output: ProviderOutput;
  /** Zod + coherence checks: the AI's answer is never used without this. */
  validation: ExtractionValidation;
  durationMs: number;
}

/** Calls a provider and validates its answer. */
export async function runExtraction(
  provider: ExtractionProvider,
  input: ExtractionInput,
): Promise<ExtractionRun> {
  if (input.images.length === 0) throw new ExtractionError("Aucune capture envoyée.");
  const start = performance.now();
  const output = await provider.extract(input);
  const durationMs = performance.now() - start;
  return {
    provider: provider.name,
    requestedModel: provider.model,
    output,
    validation: validateExtraction(output.raw, input.context),
    durationMs,
  };
}

const EFFORTS: ClaudeEffort[] = ["low", "medium", "high", "xhigh", "max"];

/**
 * Builds a real provider from the environment. Model names are never hard-coded:
 * they come from CLAUDE_EXTRACTION_MODEL / GEMINI_EXTRACTION_MODEL (or an explicit argument).
 */
export function createProvider(
  name: "claude" | "gemini",
  options: {
    model?: string;
    prompt?: ExtractionPrompt;
    env?: Record<string, string | undefined>;
  } = {},
): ExtractionProvider {
  const env = options.env ?? process.env;
  const prompt = options.prompt ?? loadPrompt(env.EXTRACTION_PROMPT_VERSION ?? "v1");
  if (name === "claude") {
    const model = options.model ?? env.CLAUDE_EXTRACTION_MODEL;
    if (!model)
      throw new ExtractionError(
        "Modèle Claude non configuré : définir CLAUDE_EXTRACTION_MODEL dans .env.local.",
      );
    const effort = env.CLAUDE_EFFORT as ClaudeEffort | undefined;
    if (effort && !EFFORTS.includes(effort))
      throw new ExtractionError(`CLAUDE_EFFORT invalide : ${effort}`);
    return new ClaudeProvider({ model, prompt, effort });
  }
  const model = options.model ?? env.GEMINI_EXTRACTION_MODEL;
  if (!model)
    throw new ExtractionError(
      "Modèle Gemini non configuré : définir GEMINI_EXTRACTION_MODEL dans .env.local.",
    );
  return new GeminiProvider({ model, prompt, apiKey: env.GEMINI_API_KEY });
}
