import type { ExtractionInput, ExtractionProvider, ProviderOutput } from "./types";

/** Fake provider: answers with a canned response. Lets the bench and the app run without any API key. */
export class MockProvider implements ExtractionProvider {
  readonly name = "mock";
  readonly model = "mock";

  constructor(private readonly respond: (input: ExtractionInput) => unknown | Promise<unknown>) {}

  async extract(input: ExtractionInput): Promise<ProviderOutput> {
    const raw = await this.respond(input);
    return { raw, model: "mock", usage: { inputTokens: 0, outputTokens: 0 } };
  }
}
