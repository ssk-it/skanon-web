import { drawDot } from "./graphviz";

/*
 * Reads a diagram with the engine that draws it — scopings 2026-074 and 2026-077 of ssk-it/ssk-canon.
 *
 * Given by the views to `VerificationService.checkDiagrams`, one parser per language: the core imports no renderer (docs/practices.md, « Layers »). Each engine is loaded on first use, and shared with display, which imports the same modules; reading needs no initialisation, theme or security level, which only concern drawing.
 */
/** A Mermaid source read by Mermaid. */
async function parseMermaid(text: string): Promise<unknown> {
  const mermaid = (await import("mermaid")).default;
  return mermaid.parse(text);
}

/** A DOT source read by Graphviz: resolves when it draws, warnings included, rejects with Graphviz's message otherwise. */
async function parseDot(text: string): Promise<void> {
  await drawDot(text);
}

/** The parsers by language, as `@ssk-it/canon-check` expects them. */
export const diagramParsers = { mermaid: parseMermaid, dot: parseDot };
