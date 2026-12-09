import { expect, test } from "bun:test";
import { withBrowserPage } from "./test-support/browser";
import {
  svgFigureA11y,
  tableCellProps,
  themeToggleProps,
} from "./src/report-runtime-semantics";

const read = (path: string) => Bun.file(`${import.meta.dir}/${path}`).text();

test("registered report components synchronize query state alongside mdxcn blocks", async () => {
  await withBrowserPage(new URL("about:blank"), async page => {
    await page.route(/^https:\/\/report\.test\/report-[\w.-]+\.js$/, route =>
      route.fulfill({
        path: `${import.meta.dir}/dist${new URL(route.request().url()).pathname}`,
        contentType: "text/javascript",
      }),
    );
    await page.route("https://report.test/report?*", route =>
      route.fulfill({
        contentType: "text/html",
        body: `
          <div id="root"></div>
          <script type="text/mdx" id="source"><PageControl />

<Quote by="Editor">

A rendered quotation.

</Quote></script>
          <script type="module">
            import "/report-runtime.esm.js";
            const { html, Nuqs, mountDocument } = window.Zenyr.report;
            function PageControl() {
              const [page, setPage] = Nuqs.useQueryState(
                "page",
                Nuqs.parseAsInteger.withDefault(1).withOptions({ history: "push" })
              );
              return html\`<button onClick=\${() => setPage(page + 1)}>Page \${page}</button>\`;
            }
            mountDocument({ root: "#root", source: "#source", components: { PageControl } });
          </script>`,
      }),
    );

    await page.goto("https://report.test/report?page=2&keep=1");
    await page.locator(".report-mdxcn-Quote blockquote").waitFor();
    await page.getByRole("button", { name: "Page 2" }).click();
    await page.waitForURL("https://report.test/report?page=3&keep=1");
    await page.getByRole("button", { name: "Page 3" }).waitFor();

    await page.goBack();
    await page.getByRole("button", { name: "Page 2" }).waitFor();
  });
});

test("GFM table cells preserve alignment and identify column headers", async () => {
  expect(tableCellProps("center", true)).toEqual({
    style: { textAlign: "center" },
    scope: "col",
  });
  expect(tableCellProps("right", false)).toEqual({
    style: { textAlign: "right" },
  });
  expect(tableCellProps(null, false)).toEqual({});

  const runtime = await read("src/report-runtime.esm.ts");
  expect(runtime).toContain(
    "tableCellProps(node.align?.[cellKey], Cell === \"th\")",
  );
});

test("theme toggle exposes its current state and next action", () => {
  expect(themeToggleProps(false)).toEqual({
    label: "다크 모드로 전환",
    "aria-label": "다크 모드로 전환",
    "aria-pressed": false,
  });
  expect(themeToggleProps(true)).toEqual({
    label: "라이트 모드로 전환",
    "aria-label": "라이트 모드로 전환",
    "aria-pressed": true,
  });
});

test("report CSS sets relaxed reading rhythm and a conservative print baseline", async () => {
  const css = await read("src/report-runtime.css");
  expect(css).toMatch(/main\s*{[^}]*line-height:\s*1\.65;/s);

  const print = css.match(/@media print\s*{([\s\S]*)}\s*$/)?.[1] ?? "";
  expect(print).toMatch(/\.report-theme-control\s*{[^}]*display:\s*none !important;/s);
  expect(print).toMatch(/main\.report-document\s*{[^}]*padding:\s*0;/s);
  expect(print).toContain("--mantine-color-body: #fff;");
  expect(print).toContain("--mantine-color-text: #000;");
  expect(print).toMatch(/tr,[^}]*break-inside:\s*avoid;/s);
  expect(print).toMatch(/figure,[^}]*break-inside:\s*avoid;/s);
  expect(print).toContain(".mantine-Card-root");
});



test("dimmed text meets WCAG AA contrast in light and dark themes", async () => {
  const css = await read("src/report-runtime.css");
  const dimmed = (scheme: "light" | "dark") =>
    css.match(new RegExp(`html\\[data-mantine-color-scheme="${scheme}"\\]\\s*\\{[^}]*--mantine-color-dimmed:\\s*(#[0-9a-f]{6})`, "i"))?.[1];
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const contrast = (foreground: string, background: string) => {
    const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
  };

  expect(dimmed("light")).toBe("#6b737b");
  expect(dimmed("dark")).toBe("#929292");
  expect(contrast(dimmed("light")!, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(dimmed("dark")!, "#242424")).toBeGreaterThanOrEqual(4.5);
});

test("hash targets scroll smoothly, highlight without changing target styles, and clear safely", async () => {
  const css = await read("src/report-runtime.css");
  const runtime = await read("src/report-runtime.esm.ts");
  expect(css).toMatch(/html\s*{[^}]*scroll-behavior:\s*smooth;/s);
  expect(css).toMatch(/\.report-target-highlight\s*{[^}]*background:\s*var\(--mantine-color-yellow-light\);[^}]*animation:\s*report-target-highlight 2\.4s ease-out forwards;/s);
  expect(css).not.toMatch(/:target\s*(?:::before|::after)?\s*{/);
  expect(css).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*html\s*{\s*scroll-behavior:\s*auto;/s);
  expect(runtime).toContain('document.querySelector<HTMLElement>(":target")');
  expect(runtime).toContain('target.scrollIntoView({');
  expect(runtime).toContain('highlight.className = "report-target-highlight"');
  expect(runtime).toContain('history.replaceState(history.state, "", `${location.pathname}${location.search}`)');
  expect(runtime).toMatch(/try \{[\s\S]*history\.replaceState[\s\S]*\} catch \{/);
  expect(runtime).toContain('window.addEventListener("hashchange", highlightRenderedTarget)');
  expect(runtime).toContain('window.removeEventListener("hashchange", highlightRenderedTarget)');
});

test("report CSS keeps tables compact and inline code subtly distinct", async () => {
  const css = await read("src/report-runtime.css");
  expect(css).toMatch(/table\s*{[^}]*font-size:\s*0\.9rem;[^}]*line-height:\s*1\.55;/s);
  expect(css).toMatch(
    /code:not\(pre code\)\s*{[^}]*padding:\s*0\.08em 0\.28em;[^}]*border-radius:\s*0\.25em;[^}]*background:\s*color-mix\(in srgb, currentColor 6%, transparent\);/s,
  );
  expect(css).not.toMatch(/(?:^|[,\s])pre code\s*{/m);
});

test("static SVG figure contract is accessible, sanitized and dependency-free", async () => {
  expect(svgFigureA11y("request-path", "Request path", "Request traverses edge")).toEqual({
    role: "img",
    "aria-labelledby": "request-path-title request-path-description",
  });
  expect(() => svgFigureA11y("bad id", "Diagram")).toThrow();
  expect(() => svgFigureA11y("diagram", " ")).toThrow();
  const runtime = await read("src/report-svg.ts");
  expect(runtime).toContain("function SvgFigure");
  expect(runtime).toContain("new DOMParser()");
  expect(runtime).toContain("document.createElementNS(svgNamespace, element.localName)");
  expect(runtime).toContain('document.createElementNS(svgNamespace, "title")');
  expect(runtime).toContain("return safeSvg;");
  expect(runtime).not.toContain("document.importNode(svg, true)");
  expect(runtime).toContain("contains an external reference");
  expect(runtime).toContain('"marker-start", "marker-mid", "marker-end"');
  expect(await read("src/report-runtime.esm.ts")).toContain("defaultComponents: ComponentRegistry = { ...mdxcnComponents, ReportSection, ReportGrid, ThemeToggle, SvgFigure, OssLicenseFooter }");
  expect(runtime).not.toMatch(/from ["']mermaid["']/);
});

test("license popover describes scope, complete generated closure, and avoids duplication", async () => {
  const inventory = await read("src/oss-licenses.ts");
  const runtime = await read("src/report-runtime.esm.ts");
  expect(inventory).toContain("GENERATED by generate-oss-licenses.ts");
  expect(inventory.match(/\"name\":/g)?.length).toBeGreaterThan(100);
  const generator = await read("generate-oss-licenses.ts");
  expect(generator).toContain('lock.workspaces[""].dependencies');
  expect(generator).toContain("spec.dependencies");
  expect(generator).toContain("spec.peerDependencies");
  expect(inventory).toContain('"name": "react"');
  expect(inventory).toContain('"name": "@floating-ui/react"');
  expect(inventory).toContain('"name": "@fontsource/ibm-plex-sans-kr"');
  expect(inventory).toContain('"license": "OFL-1.1"');
  expect(runtime).toContain("Popover.Target");
  expect(runtime).toContain("Popover.Dropdown");
  expect(runtime).toContain("complete production dependency closure resolved from bun.lock");
  expect(runtime).toContain('appendLicenseFooter: !containsComponent(tree, "OssLicenseFooter")');
  expect(runtime).toContain('mdxProps(node).source === "diagram-design"');
  expect(runtime).toContain("mergeLicenses(documentLicenses, hasDiagramDesignFigure(tree))");
  expect(runtime).toContain("Document license projectUrl must be an HTTPS URL");
  expect(runtime).toContain('name: "diagram-design"');
  expect(runtime).toContain('version: "2.3.1"');
  expect(runtime).toContain("noopener noreferrer");
});

test("diagram and footer CSS is responsive, printable and motion-safe", async () => {
  const css = await read("src/report-runtime.css");
  expect(css).toMatch(/\.report-svg-canvas svg\s*{[^}]*width:\s*100%;[^}]*height:\s*auto;/s);
  expect(css).toContain("@media (max-width: 32rem)");
  expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  const print = css.match(/@media print\s*{([\s\S]*)}\s*$/)?.[1] ?? "";
  expect(print).toContain("figure");
});


test("document provenance is opt-in, string-only, merged and deduplicated", async () => {
  const runtime = await read("src/report-runtime.esm.ts");
  expect(runtime).toContain("documentLicenses?: readonly DocumentLicense[]");
  expect(runtime).toContain("normalizeDocumentLicenses");
  expect(runtime).toContain("new Map(normalized.map");
  expect(runtime).toContain("hasDiagramDesignFigure");
  expect(runtime).not.toContain('node.name === "SvgFigure" && !');
  const readme = await read("README.md");
  expect(readme).toContain('source="diagram-design"');
  expect(readme).toContain("ordinary hand-authored SVG must not produce a false notice");
  expect(readme).toContain("every field is inert text");
});


test("SVG figures retain namespaces and geometry in a real browser", async () => {
  await withBrowserPage(new URL("./examples/svg-namespace-test.html", import.meta.url), async page => {
    await page.locator("body[data-svg-namespace]").waitFor();
    const body = page.locator("body");
    expect(await body.getAttribute("data-svg-namespace")).toBe("http://www.w3.org/2000/svg");
    expect(await body.getAttribute("data-shape-namespace")).toBe("http://www.w3.org/2000/svg");
    expect(await body.getAttribute("data-shape-width")).toBe("80");
    expect(await body.getAttribute("data-a11y")).toBe("namespace-contract-title namespace-contract-description");
    expect(await body.getAttribute("data-clip")).toBe("url(#namespace-contract-clip)");
  });
}, 15_000);

test("invalid SVG figures preserve prose and expose a figure failure", async () => {
  await withBrowserPage(new URL("./examples/svg-namespace-test.html", import.meta.url), async page => {
    await page.locator("body[data-svg-namespace]").waitFor();
    for (const svg of [
      '<svg><rect width="10" height="10" /></svg>',
      '<svg viewBox="0 0 100 40"><rect id="same"/><rect id="same"/></svg>',
      '<svg viewBox="0 0 100 40"><use href="#missing"/></svg>',
      '<svg viewBox="0 0 100 40"><script /></svg>',
      '<svg viewBox="0 0 100 40"><rect id="title"/></svg>',
    ]) {
      const id = `failure-${Math.random().toString(36).slice(2)}`;
      await page.evaluate(({ svg, id }) => {
        const root = document.createElement("div");
        const source = document.createElement("script");
        source.type = "text/plain";
        source.textContent = `Retained prose\n\n<SvgFigure id="${id}" label="Broken figure" description="Accessible explanation">\n\`\`\`svg\n${svg}\n\`\`\`\n</SvgFigure>`;
        document.body.append(root, source);
        (window as any).Zenyr.report.mountDocument({ root, source });
      }, { svg, id });
      await page.locator(`[data-figure-error="${id}"]`).waitFor();
      expect(await page.locator(`[data-figure-error="${id}"]`).textContent()).toContain("Accessible explanation");
    }
    expect(await page.getByText("Retained prose", { exact: true }).count()).toBe(5);
  });
}, 15_000);
