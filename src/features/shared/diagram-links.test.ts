import { describe, expect, it } from "vitest";
import { sanitizeDiagram } from "./diagram";

/**
 * What a drawn diagram may carry — scoping 2026-077 of ssk-it/ssk-canon.
 *
 * Graphviz turns a node's `URL` or `href` into a link: `javascript:` is removed by DOMPurify, `https:` is kept. A click on a diagram enlarges it; it goes nowhere else.
 */
describe("sanitising a drawn diagram", () => {
  const linked =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
    '<g><a xlink:href="https://example.org" href="https://example.org" xlink:title="a">' +
    '<text x="1" y="2">Planifié</text></a></g></svg>';

  it("removes link attributes, keeping the label", () => {
    const svg = sanitizeDiagram(linked, "dot");

    expect(svg).toContain("Planifié");
    expect(svg).not.toContain("example.org");
    expect(svg).not.toMatch(/href=/);
  });

  it("still removes what the SVG profile removes", () => {
    const svg = sanitizeDiagram(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><foreignObject><div>x</div></foreignObject><text>ok</text></svg>',
      "dot",
    );
    expect(svg).not.toContain("script");
    expect(svg).not.toContain("foreignObject");
    expect(svg).toContain("ok");
  });
});
