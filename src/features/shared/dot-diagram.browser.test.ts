import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { violations } from "../../accessibility-testing";
import { resetInjection } from "../../core/injection";
import "../../styles.css";
import RenderedMarkdown from "./RenderedMarkdown.vue";

/**
 * A DOT diagram in a real engine — scoping 2026-077 of ssk-it/ssk-canon: what jsdom does not see, the colours the page actually computes, and the keyboard.
 */
let view: VueWrapper | undefined;

afterEach(() => {
  view?.unmount();
  view = undefined;
  document.querySelector(".pc-diagramme-agrandi")?.remove();
  delete document.documentElement.dataset["theme"];
  resetInjection();
});

const TEXT =
  'Un texte.\n\n```dot\ndigraph { rankdir=LR; a [label="Planifié"]; a -> b }\n```';

async function draw(): Promise<HTMLElement> {
  view = mount(RenderedMarkdown, {
    props: { text: TEXT },
    attachTo: document.body,
  });
  for (let i = 0; i < 50; i++) {
    await flushPromises();
    if (view.element.querySelector(".pc-diagramme svg")) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  return view.element as HTMLElement;
}

describe("DOT diagram in the browser", () => {
  describe.each([["clair"], ["sombre"]])("theme %s", (theme) => {
    it("draws its labels and lines in the page's text colour, with no violation axe can see", async () => {
      document.documentElement.dataset["theme"] = theme;
      const root = await draw();
      const svg = root.querySelector(".pc-diagramme svg")!;
      const page = getComputedStyle(root).color;

      const label = svg.querySelector("g.node text")!;
      const line = svg.querySelector("g.edge path")!;
      expect(getComputedStyle(label).fill).toBe(page);
      expect(getComputedStyle(line).stroke).toBe(page);
      expect(await violations(root)).toEqual([]);
    }, 30_000);
  });

  it("enlarges by keyboard, and closes with Escape", async () => {
    const root = await draw();
    const slot = root.querySelector<HTMLElement>(".pc-diagramme")!;

    slot.focus();
    await userEvent.keyboard("{Enter}");
    const enlarged = document.querySelector(".pc-diagramme-agrandi");
    expect(enlarged?.querySelector("svg")).not.toBeNull();
    expect(enlarged?.textContent).toContain("Planifié");

    await userEvent.keyboard("{Escape}");
    expect(document.querySelector(".pc-diagramme-agrandi")).toBeNull();
  }, 30_000);
});
