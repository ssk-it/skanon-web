import { flushPromises, mount } from "@vue/test-utils";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { inject } from "../../core/injection";
import { ThemeService } from "../../core/ui/theme.service";
import RenderedMarkdown from "./RenderedMarkdown.vue";

/**
 * DOT diagrams drawn by Graphviz — scoping 2026-077 of ssk-it/ssk-canon.
 *
 * The engine is the real one, `@viz-js/viz`: it needs no DOM, and jsdom draws with it what the browser draws. The module is only wrapped, to count its imports: a page without a DOT block must not load it. The cases share the module's state — the engine loaded once per page session —, so they run in order: the page without DOT comes first.
 */
const imports = vi.hoisted(() => ({ viz: 0, instances: 0 }));

vi.mock("@viz-js/viz", async (original) => {
  imports.viz++;
  const actual = await original<typeof import("@viz-js/viz")>();
  return {
    ...actual,
    instance: () => {
      imports.instances++;
      return actual.instance();
    },
  };
});

// Mermaid is not what is tested here; its real drawing fails under jsdom (`getBBox`).
vi.mock("mermaid", () => ({
  default: {
    initialize: () => {},
    render: async () => ({
      svg: '<svg xmlns="http://www.w3.org/2000/svg"><text>mermaid</text></svg>',
    }),
  },
}));

const style = document.createElement("style");
beforeAll(() => {
  // The page's text colour, which Graphviz receives for what the author left uncoloured.
  style.textContent =
    ".markdown-rendu { color: rgb(27, 27, 31); } [data-theme='sombre'] .markdown-rendu { color: rgb(227, 227, 227); }";
  document.head.appendChild(style);
});
afterAll(() => style.remove());

async function draw(text: string) {
  const view = mount(RenderedMarkdown, {
    props: { text },
    attachTo: document.body,
  });
  await settle();
  return view;
}

async function settle() {
  for (let i = 0; i < 20; i++) {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 20));
  }
}

const dot = (source: string) =>
  "Un texte.\n\n```dot\n" + source + "\n```\n\nLa suite.";

describe("DOT diagrams", () => {
  it("does not load Graphviz for a page with Mermaid only", async () => {
    const view = await draw("```mermaid\nflowchart LR\n  A --> B\n```");

    expect(view.html()).toContain("mermaid");
    expect(imports.viz).toBe(0);
    view.unmount();
  });

  it("draws a dot block in place, enlargeable", async () => {
    const view = await draw(dot('digraph { a [label="Planifié"]; a -> b }'));
    const slot = view.element.querySelector(".pc-diagramme");

    expect(imports.viz).toBe(1);
    expect(slot?.querySelector("svg")).not.toBeNull();
    expect(slot?.textContent).toContain("Planifié");
    expect(slot?.getAttribute("role")).toBe("button");
    expect(slot?.getAttribute("tabindex")).toBe("0");
    expect(view.text()).toContain("Un texte.");
    expect(view.text()).toContain("La suite.");
    view.unmount();
  });

  it("gives the page's text colour to what the author left uncoloured, and keeps the author's", async () => {
    const view = await draw(dot("digraph { a; b [color=red, fontcolor=red] }"));
    const svg = view.element.querySelector(".pc-diagramme svg")!;
    const [a, b] = [...svg.querySelectorAll("g.node")];

    expect(a!.querySelector("ellipse")?.getAttribute("stroke")).toBe("#1b1b1f");
    expect(a!.querySelector("text")?.getAttribute("fill")).toBe("#1b1b1f");
    expect(b!.querySelector("ellipse")?.getAttribute("stroke")).toBe("red");
    expect(b!.querySelector("text")?.getAttribute("fill")).toBe("red");
    // The background is the page's: a white rectangle would glare in dark mode.
    expect(svg.querySelector("polygon[fill='white']")).toBeNull();
    view.unmount();
  });

  it("redraws on a theme switch", async () => {
    const theme = inject(ThemeService);
    const view = await draw(dot("digraph { a }"));

    theme.theme.set("sombre");
    await nextTick();
    await settle();

    const text = view.element.querySelector(".pc-diagramme svg text");
    expect(text?.getAttribute("fill")).toBe("#e3e3e3");
    theme.theme.set("systeme");
    view.unmount();
  });

  it("removes the links Graphviz draws", async () => {
    const view = await draw(
      dot(
        'digraph { a [URL="https://example.org"]; b [href="javascript:alert(1)"] }',
      ),
    );
    const slot = view.element.querySelector(".pc-diagramme")!;

    expect(slot.querySelector("svg")).not.toBeNull();
    expect(slot.innerHTML).not.toContain("example.org");
    expect(slot.innerHTML).not.toContain("javascript");
    expect(slot.innerHTML).not.toMatch(/href=/);
    view.unmount();
  });

  it("shows Graphviz's message in place of a faulty diagram", async () => {
    const view = await draw(dot("digraph { a -> }"));

    expect(view.text()).toContain("Un texte.");
    expect(view.text()).toContain("La suite.");
    expect(view.html()).toContain("pc-diagramme-erreur");
    expect(view.text()).toContain("Ce diagramme n’a pas pu être dessiné");
    expect(view.text()).toMatch(/syntax error/i);
    view.unmount();
  });

  it("draws a diagram Graphviz only warns about", async () => {
    // An unknown shape: Graphviz warns, and draws a box.
    const view = await draw(dot("digraph { a [shape=inconnue] }"));

    expect(view.html()).not.toContain("pc-diagramme-erreur");
    expect(view.element.querySelector(".pc-diagramme svg")).not.toBeNull();
    view.unmount();
  });

  it("loads the engine once for every page", () => {
    expect(imports.instances).toBe(1);
  });
});
