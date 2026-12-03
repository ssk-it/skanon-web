import DOMPurify from "dompurify";

/**
 * Detecting diagrams in rendered Markdown — RG-diagrammes-rendus.
 *
 * Separate from the rendering itself, and with no dependency on the engines: this module decides **whether** an engine will be loaded, and which one, and it must be able to answer without them. A page without a diagram thus pays nothing more than before; a page with Mermaid only does not pay for Graphviz (scoping 2026-077 of ssk-it/ssk-canon).
 */

/**
 * The languages a diagram is written in: Mermaid, or DOT when its layout carries the meaning — scoping 2026-077. Only ```dot is drawn, not ```graphviz: the name GitHub colours, and the one the check reads.
 */
export type DiagramLanguage = "mermaid" | "dot";

/** A diagram found in rendered Markdown. */
export interface FoundDiagram {
  /** Unique identifier in the page, linking the slot to its source. */
  readonly id: string;
  /** The language it is written in, which decides the engine that draws it. */
  readonly language: DiagramLanguage;
  /** The diagram's text, as the engine expects it. */
  readonly source: string;
  /** The HTML where this block was replaced by its slot. */
  readonly html: string;
}

/** The slot a diagram occupies while waiting to be drawn. */
export function diagramMarker(id: string): string {
  return `<div class="pc-diagramme" data-diagramme="${id}"></div>`;
}

/**
 * The `mermaid` and `dot` blocks of a rendered HTML, replaced by their slot.
 *
 * The text is restored to its original form: the Markdown rendering escaped the angle brackets and ampersands, which the diagram engine expects intact. Passing it the escaped text would produce a syntax error on an otherwise correct diagram — and the author would search for a long time.
 */
export function extractDiagrams(html: string): FoundDiagram[] {
  const found: FoundDiagram[] = [];
  let current = html;
  let n = 0;

  const pattern =
    /<pre><code class="language-(mermaid|dot)">([\s\S]*?)<\/code><\/pre>/g;
  let m: RegExpExecArray | null;

  while ((m = pattern.exec(html)) !== null) {
    const id = `d${n++}-${Math.random().toString(36).slice(2, 8)}`;
    const language = m[1] as DiagramLanguage;
    const source = unescape(m[2]);
    current = current.replace(m[0], diagramMarker(id));
    found.push({ id, language, source, html: current });
  }

  // Each entry carries the HTML as it is after its own replacement; the last one therefore carries the one where all blocks have been replaced. That is the one the caller displays.
  return found.map((d) => ({ ...d, html: current }));
}

/** Restores to the text the characters the Markdown rendering escaped. */
function unescape(text: string): string {
  return (
    text
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      // The ampersand last: restoring it first would reread as an entity what was not one in the source.
      .replace(/&amp;/g, "&")
  );
}

/**
 * The engine's theme, deduced from the application's.
 *
 * A frozen theme leaves, in the other mode, text the colour of the shapes carrying it: the diagram displays, its labels are unreadable. That is costlier than an absence — nothing signals that something is missing, and the reader believes the diagram is meant to look that way.
 */
export function themeMermaid(
  effective: "clair" | "sombre",
): "dark" | "neutral" {
  return effective === "sombre" ? "dark" : "neutral";
}

/**
 * What Graphviz draws with when the author wrote no colour — scoping 2026-077.
 *
 * Graphviz has no theme: left alone, it draws black on a white background, which glares in dark mode and loses its lines there. The page's text colour is given as the default of the graph, its nodes and its edges, on a transparent background. A default only: an attribute the author wrote on an element wins over it, and stays the same in both themes.
 */
export function graphvizDefaults(color: string) {
  return {
    graphAttributes: { bgcolor: "transparent", color, fontcolor: color },
    nodeAttributes: { color, fontcolor: color },
    edgeAttributes: { color, fontcolor: color },
  };
}

/**
 * A computed CSS colour as Graphviz reads it.
 *
 * The browser gives `rgb()` or `rgba()`, which Graphviz does not know: it reads `#rrggbb`, and `#rrggbbaa` for transparency. A colour it cannot be given falls back to black, Graphviz's own default — the drawing it would have made anyway.
 */
export function graphvizColor(css: string): string {
  const m =
    /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(
      css.trim(),
    );
  if (!m) return "black";
  const hex = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, "0");
  const [r, g, b] = [m[1], m[2], m[3]].map(Number) as [number, number, number];
  const alpha = m[4];
  const rgb = `#${hex(r)}${hex(g)}${hex(b)}`;
  if (alpha === undefined) return rgb;
  const a = alpha.endsWith("%")
    ? Number.parseFloat(alpha) / 100
    : Number(alpha);
  return a >= 1 ? rgb : rgb + hex(a * 255);
}

/**
 * A drawn diagram, as it may enter the page.
 *
 * The engine produces markup from a text the application does not control: it goes through DOMPurify's SVG profile, as the rest. Graphviz also turns a node's `URL` or `href` into a link, which the profile keeps when it is `https:`: on a DOT diagram, link attributes are removed — a click enlarges the diagram, it goes nowhere else (scoping 2026-077). Mermaid's drawing is left as it was.
 */
export function sanitizeDiagram(
  svg: string,
  language: DiagramLanguage,
): string {
  return DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    ...(language === "dot" ? { FORBID_ATTR: ["href", "xlink:href"] } : {}),
  });
}
