import { describe, expect, it } from "vitest";
import { diagramParsers } from "./diagram-parser";

/**
 * The parsers given to the verification while writing — scopings 2026-074 and 2026-077 of ssk-it/ssk-canon: the engines that draw, so that what is reported is what the display would refuse.
 */
describe("DOT parser", () => {
  it("reads a correct graph", async () => {
    await expect(diagramParsers.dot("digraph { a -> b }")).resolves.toBe(
      undefined,
    );
  });

  it("refuses a faulty graph with Graphviz's message", async () => {
    await expect(diagramParsers.dot("digraph { a -> }")).rejects.toThrow(
      /syntax error/i,
    );
  });

  it("accepts a graph Graphviz only warns about", async () => {
    await expect(
      diagramParsers.dot("digraph { a [shape=inconnue] }"),
    ).resolves.toBe(undefined);
  });
});
