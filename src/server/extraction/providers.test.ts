import { describe, expect, it } from "vitest";
import { extraction, sampleRoster, xPlayer, xTeam } from "@/core/fixtures";
import { buildClaudeRequest } from "./claude";
import { buildGeminiRequest, geminiResponseSchema } from "./gemini";
import { ExtractionError, MockProvider, createProvider, runExtraction } from "./index";
import { loadPrompt } from "./prompt";
import type { ExtractionInput } from "./types";

const prompt = loadPrompt("v1");
const input: ExtractionInput = {
  images: [
    { mediaType: "image/png", base64: "AAAA", name: "a.png" },
    { mediaType: "image/jpeg", base64: "BBBB", name: "b.jpg" },
  ],
  roster: sampleRoster(),
  context: { tournamentName: "Test", matchNumber: 1, mode: "squad", teamSize: 4 },
};

describe("Claude request", () => {
  const req = buildClaudeRequest(input, { model: "model-from-env", prompt, effort: "high" });

  it("uses the model given by configuration and the SYSTEM prompt", () => {
    expect(req.model).toBe("model-from-env");
    expect(req.system).toBe(prompt.system);
    expect(req.output_config.effort).toBe("high");
  });

  it("labels each capture before the image, then sends the USER text", () => {
    const content = req.messages[0].content;
    expect(content.map((b) => b.type)).toEqual(["text", "image", "text", "image", "text"]);
    expect(content[0]).toEqual({ type: "text", text: "[image 0]" });
    expect(content[3]).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: "BBBB" },
    });
  });

  it("forces a JSON answer matching the extraction schema", () => {
    const format = req.output_config.format as unknown as {
      type: string;
      schema: { properties: Record<string, unknown> };
    };
    expect(format.type).toBe("json_schema");
    expect(Object.keys(format.schema.properties).sort()).toEqual(["screens", "teams", "warnings"]);
  });
});

describe("Gemini request", () => {
  it("forces JSON with the extraction schema and interleaves captures", () => {
    const req = buildGeminiRequest(input, { model: "gemini-model-from-env", prompt });
    expect(req.model).toBe("gemini-model-from-env");
    expect(req.config?.responseMimeType).toBe("application/json");
    expect(req.config?.systemInstruction).toBe(prompt.system);
    const parts = (req.contents as { parts: Record<string, unknown>[] }[])[0].parts;
    expect(parts[0]).toEqual({ text: "[image 0]" });
    expect(parts[1]).toMatchObject({ inlineData: { data: "AAAA", mimeType: "image/png" } });
    expect(parts).toHaveLength(5);
  });

  it("sends a schema without the $schema meta key", () => {
    const schema = geminiResponseSchema();
    expect(schema.$schema).toBeUndefined();
    expect(schema.type).toBe("object");
  });
});

describe("createProvider", () => {
  it("never invents a model name: missing configuration is an explicit error", () => {
    expect(() => createProvider("claude", { prompt, env: {} })).toThrow(/CLAUDE_EXTRACTION_MODEL/);
    expect(() => createProvider("gemini", { prompt, env: {} })).toThrow(/GEMINI_EXTRACTION_MODEL/);
    expect(() =>
      createProvider("claude", {
        prompt,
        env: { CLAUDE_EXTRACTION_MODEL: "m", CLAUDE_EFFORT: "turbo" },
      }),
    ).toThrow(/CLAUDE_EFFORT/);
  });

  it("requires the Gemini key before any call", () => {
    expect(() =>
      createProvider("gemini", { prompt, env: { GEMINI_EXTRACTION_MODEL: "m" } }),
    ).toThrow(/GEMINI_API_KEY/);
  });

  it("builds providers from the environment", () => {
    const c = createProvider("claude", {
      prompt,
      env: { CLAUDE_EXTRACTION_MODEL: "claude-x", ANTHROPIC_API_KEY: "test" },
    });
    expect([c.name, c.model]).toEqual(["claude", "claude-x"]);
    const g = createProvider("gemini", {
      prompt,
      env: { GEMINI_EXTRACTION_MODEL: "gemini-x", GEMINI_API_KEY: "test" },
    });
    expect([g.name, g.model]).toEqual(["gemini", "gemini-x"]);
  });
});

describe("runExtraction", () => {
  it("always validates the provider's answer", async () => {
    const good = new MockProvider(() => extraction([xTeam(1, [xPlayer("A", 1)])]));
    const run = await runExtraction(good, input);
    expect(run.validation.ok).toBe(true);
    expect(run.provider).toBe("mock");

    const bad = new MockProvider(() => ({ teams: "nope" }));
    const badRun = await runExtraction(bad, input);
    expect(badRun.validation.ok).toBe(false);
    expect(badRun.validation.data).toBeNull();
  });

  it("refuses a call without captures", async () => {
    await expect(
      runExtraction(new MockProvider(() => ({})), { ...input, images: [] }),
    ).rejects.toBeInstanceOf(ExtractionError);
  });
});
