import type { RenderOptions, Viz } from "@viz-js/viz";

/**
 * Graphviz, compiled to WebAssembly by `@viz-js/viz` — scoping 2026-077 of ssk-it/ssk-canon.
 *
 * Imported on demand only: the module weighs 1.2 MB, the WebAssembly included, and a page without a DOT block must not pay for it. An ordinary import would put it in the main bundle, loaded everywhere. Display and the verification while writing share this module, hence a single instance.
 */
let engine: Promise<Viz> | null = null;

export function loadGraphviz(): Promise<Viz> {
  engine ??= import("@viz-js/viz").then((m) => m.instance());
  return engine;
}

/**
 * A DOT source drawn as SVG, or an error carrying Graphviz's message.
 *
 * Only a failure is an error. A warning — an unknown shape, the width of a character guessed without its font — leaves the drawing whole: refusing it would hide a diagram the reader can read (decision 07).
 */
export async function drawDot(
  source: string,
  options: Omit<RenderOptions, "format"> = {},
): Promise<string> {
  const viz = await loadGraphviz();
  const result = viz.render(source, { ...options, format: "svg" });
  if (result.status === "success") return result.output;
  const error =
    result.errors.find((e) => e.level === "error") ?? result.errors[0];
  throw new Error(error?.message ?? "Graphviz cannot read this graph");
}
