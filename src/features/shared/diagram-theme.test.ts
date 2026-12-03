import { describe, expect, it } from "vitest";
import { graphvizColor, graphvizDefaults, themeMermaid } from "./diagram";

/**
 * The engine's theme follows the application's.
 *
 * The corrected defect: a frozen light theme left, in dark mode, dark text on dark shapes. Diagrams were displayed — bubbles without a readable label —, which is worse than an absence: nothing signalled that something was wrong.
 */
describe("diagram engine theme", () => {
  it("uses a dark theme when the application is dark", () => {
    expect(themeMermaid("sombre")).toBe("dark");
  });

  it("uses a light theme when the application is light", () => {
    expect(themeMermaid("clair")).toBe("neutral");
  });
});

/**
 * Graphviz has no theme: it draws in black on white what the author did not colour. The page's text colour is given as the default of the graph, its nodes and its edges — scoping 2026-077 of ssk-it/ssk-canon. A default only: a colour the author wrote on an element wins over it, in both themes.
 */
describe("Graphviz defaults", () => {
  it("gives a transparent background and the text colour to graph, nodes and edges", () => {
    expect(graphvizDefaults("#e3e3e3")).toEqual({
      graphAttributes: {
        bgcolor: "transparent",
        color: "#e3e3e3",
        fontcolor: "#e3e3e3",
      },
      nodeAttributes: { color: "#e3e3e3", fontcolor: "#e3e3e3" },
      edgeAttributes: { color: "#e3e3e3", fontcolor: "#e3e3e3" },
    });
  });

  it("writes a computed colour as Graphviz reads it", () => {
    // Graphviz does not read `rgb()`: it reads `#rrggbb`, or `#rrggbbaa`.
    expect(graphvizColor("rgb(27, 27, 31)")).toBe("#1b1b1f");
    expect(graphvizColor("rgba(255, 255, 255, 0.5)")).toBe("#ffffff80");
    expect(graphvizColor("rgb(27 27 31)")).toBe("#1b1b1f");
  });

  it("falls back to black on a colour it cannot read", () => {
    // Graphviz's own default: what an unreadable colour costs is the drawing it would have made anyway.
    expect(graphvizColor("")).toBe("black");
    expect(graphvizColor("canvastext")).toBe("black");
  });
});
