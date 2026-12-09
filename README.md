# zenyr/cdn

Versioned browser assets for embed compatibility experiments.

## Assets

- `dist/probe.iife.js`: minimal classic-script loading probe
- `dist/probe.esm.js`: minimal standalone ES module loading probe
- `dist/embed-test.iife.js`: React 19 + Mantine 9 external IIFE experiment
- `dist/embed-test.iife.css`: styles for the external IIFE experiment
- `dist/embed-test.esm.js`: same React/Mantine experiment as standalone ESM
- `dist/embed-test.esm.css`: styles for the ESM experiment
- `dist/fonts.css`: IBM Plex Sans KR 400/500/600/700 and IBM Plex Mono 400/500 declarations
- `dist/fonts/`: WOFF2 files split by Unicode range for on-demand browser loading
- `dist/report-runtime.esm.js`: shared React/Mantine runtime for prebaked reports
- `dist/report-runtime.esm.css`: Mantine, report baseline, and compiled mdxcn styles
- `dist/report-mdxcn-renderer.esm.js`: mdxcn components, loaded on first use
- `dist/report-shared-*.js`: React code shared by the report runtime and mdxcn renderer

Build with Bun:

```sh
bun install
bun run build
```

Tests use Bun with the pinned `playwright-core` development dependency and its
managed Chromium headless shell. Install the browser once after installing or
updating dependencies, then run the full check:

```sh
bun run test:setup
bun run check
```

On Linux CI, use `bun run test:setup --with-deps` to also install browser system
dependencies. Browser tests fail if the managed browser is missing; no system
Chrome installation is used and no tests are silently skipped.

GitHub-backed jsDelivr URL format:

```text
https://cdn.jsdelivr.net/gh/zenyr/cdn@<commit>/dist/probe.iife.js
```

Pin production consumers to a commit SHA. Do not use `main` for stable reports.

The probe ships in classic IIFE and ESM formats because embed hosts may apply different CSP rules to each. Choose the runtime format only after testing the target host; jsDelivr itself supports both.

Load `fonts.css` before the component stylesheet. Sans KR is the default UI font. The monospace stack uses IBM Plex Mono where glyphs exist and falls back to IBM Plex Sans KR for Korean.


## URL query state

The report runtime bundles [nuqs](https://nuqs.dev/) 2.10.3 and exposes its
client API as `window.Zenyr.report.Nuqs`. Components registered with
`mountDocument` are already inside the plain React adapter. When rendering
directly with `runtime.createRoot`, wrap your app in `runtime.Nuqs.NuqsAdapter`.

```js
const { html, Nuqs, mountDocument } = window.Zenyr.report;
const { useQueryState, parseAsInteger } = Nuqs;

function PageControl() {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  return html`<button onClick=${() => setPage(page + 1)}>Page ${page}</button>`;
}

// Include <PageControl /> in the MDX source.
mountDocument({ root: "#root", source: "#source", components: { PageControl } });
```

## Mixed reports and static diagrams

Fenced code blocks are highlighted once during document mounting using lowlight and
only these bundled highlight.js grammars: JavaScript (`js`, `javascript`),
TypeScript (`ts`, `typescript`), Kotlin (`kt`, `kts`, `kotlin`), JSON (`json`),
Bash (`bash`, `sh`, `shell`), CSS (`css`), XML (`xml`, `html`, `svg`),
Diff (`diff`, `patch`), Markdown (`md`, `markdown`), and YAML (`yaml`, `yml`).
Language names are case-insensitive. `text`, `txt`, `plaintext`, omitted or unknown
languages, and blocks over 20,000 UTF-16 code units stay plain text. There is no
auto-detection or additional network request. Tokens render as React text/spans;
light/dark colors inherit Mantine's semantic `*-light-color`, `*-light`, and
`dimmed` CSS tokens without re-tokenization or hardcoded palettes. Inline code stays plain.

The safe MDX walker supports prose, GFM tables, registered chart components, Mermaid diagrams, and static editorial SVG figures in one document. The mdxcn and Mermaid renderers use dynamic module imports; no worker, fetch, or `eval` is used.

### Markdown-powered mdxcn components

All 46 mdxcn visual components, the frame primitives (including `GraphArrow` and
`GraphFrameProvider`), and their data child tags are registered by default.
Write the document once in `<script type="text/mdx">` and call `mountDocument` as
usual; there is no separate fallback body to maintain. The
[compatibility gallery](examples/mdxcn-test.html) contains 76 compatibility examples and a grouped theme showcase, including
all visual components, Korean text, Markdown tables, nested checklists, and tagged data.
The gallery also includes eight Korean stress examples at `#korean-stress`: long
configuration keys and URLs, multiline comments, invoice descriptions, rich table
cells, timeline notes, steps, uptime states, and explicit Markdown line breaks.
The `Env` required legend and screen-reader text use `필수` if the document's
original MDX contains any Hangul, otherwise `required`. Detection uses the full
source (including headings, attributes, and code comments), independently for each
mounted document, rather than the page's `lang` or just the current block.
Uptime uses fixed-width CSS symbols by default, so fallback font glyph widths do
not move cells. Explicit custom glyphs still use fixed-width cells.

The gallery uses absolute jsDelivr URLs pinned to runtime commit
`dea4ad6683bad279a9a81750419565e8ffdf4da4`, so the HTML file can be copied elsewhere.
The browser tests intercept these CDN URLs with local build output; they do not
require network access or use the published bundle in place of the code under test.

The default presentation follows a restrained technical report style: unframed
charts, quiet solid table rules, monospaced typography, and small orange accents.
Light mode uses a warm off-white canvas. `palette="multi"` cycles through eight
series colors; `palette="duo"` uses the first two. Data colors are separate from
section accents, and dark mode uses lighter series variants.

Use `ReportSection` for a major group with orange corner marks. Place related
explanations in `ReportGrid`; it has two columns on wider screens and one on phones.
Individual components stay unframed unless `frame="box"`, `frame="rule"`, or
`frame="corners"` is authored or inherited from `GraphFrameProvider`.

```mdx
<ReportSection label="01 / DELIVERY" title="배포 현황">

<GraphTable title="확인 결과">

| 항목 | 상태 |
| --- | --- |
| 본문 | 준비 |
| 차트 | 준비 |

</GraphTable>

<ReportGrid>

<Callout title="01 / 작성">MDX 한 번만 작성합니다.</Callout>

<Callout title="02 / 공유">HTML 파일로 전달합니다.</Callout>

</ReportGrid>

</ReportSection>
```

```mdx
<GraphTimeline title="배포 과정">

- 준비: 설정을 확인합니다
- **배포: 새 버전을 적용합니다**
- *확인: 결과를 점검합니다*

</GraphTimeline>

<GraphTable title="확인 결과">

| 항목 | 상태 |
| --- | --- |
| 본문 | 준비 |
| 차트 | 준비 |

</GraphTable>
```

The components read ordinary Markdown lists, tables, headings, emphasis, and code
blocks. Tagged children such as `<Event date="배포" state="now">새 버전</Event>`
and `<Row>본문 | 준비</Row>` also work. The existing restricted MDX contract stays
in place: imports, JavaScript expressions, spread attributes, and expression
attributes are rejected. Use Markdown children, string attributes, and valueless
boolean attributes instead of the upstream examples' JavaScript array/object props.
Calendar numeric attributes (`year`, `month`, `today`, `weekStartsOn`) and activity
`weekStartsOn` accept numeric strings.

The runtime displays the Markdown children while the mdxcn module loads, then
replaces each block independently. Reports without mdxcn do not request that
module. A loading or rendering failure retains the block's readable children or
scalar data and marks it with `data-mdxcn-error`; `zenyr:mdxcn-error` identifies the
component. Treat either as a verification failure. This starts after the base
JavaScript runtime loads; it does not provide a no-JavaScript document fallback.

Inside mdxcn blocks, Markdown tables are passed directly to the component and
checkbox state is exposed as a disabled checkbox. Ordinary report tables retain
their scrolling wrapper. Tailwind utilities are compiled during the build without
Preflight; no Tailwind browser runtime or extra stylesheet tag is required.
Colors follow Mantine's light/dark theme, and print styles reveal animated content.

Publish the runtime, mdxcn renderer, and generated `report-shared-*.js` files from
the same build and commit together. Relative module URLs preserve the CDN commit
pin. Allow module loading from that CDN in the host CSP. The portable HTML still
references CDN assets; fully offline export is not part of this format.

The source is vendored from mdxcn commit
`884eba5356762cf49f8828db8f861dc2f33d65e4`, with its MIT license in
`src/vendor/mdxcn/LICENSE` and its notice in the generated OSS footer. Comark,
Knap, and Next.js MDX wiring are excluded because `mountDocument` supplies the
MDX integration here. See `src/vendor/mdxcn/PROVENANCE.md` before updating the source.

### Mermaid diagrams

Fenced `mermaid` code blocks (case-insensitive) render automatically with Obsidian's
[Pele](https://github.com/obsidianmd/pele), pinned to 1.10.0. All diagram types ship
in `dist/report-mermaid-renderer.esm.js`, loaded once on the first Mermaid block.
Reports without Mermaid do not download it. The renderer URL resolves relative to
the runtime URL, preserving its CDN commit pin. Publish both files together and
allow module loading from that CDN in the host CSP. While loading, source stays
visible; a loading failure uses the same error fallback as an invalid diagram. Pele owns generated SVG
rendering and escaping; authored SVG still uses the separate `SvgFigure` allowlist.
Diagram links and images are disabled. Source is limited to 20,000 UTF-16 code units
and 500 edges. Colors and fonts follow the report theme, with black-on-white print
colors. Pele measures browser fonts and adapts layout when the container resizes.

````md
```mermaid
flowchart LR
  A[브라우저] --> B[서버]
```
````

Each diagram provides a source disclosure for a text alternative. Keep essential
conclusions in surrounding prose. Invalid or oversized diagrams preserve the
report and show their source with `data-mermaid-error`; a `zenyr:mermaid-error`
event identifies the failed diagram. Treat either as a verification failure.
The generated OSS footer includes Pele's MIT notice.

```mdx
## Request path

<SvgFigure id="request-path" label="Request path"
  description="A request moves from the browser through the edge to the origin."
  caption="The edge serves cache hits before origin fallback.">
```svg
<svg viewBox="0 0 640 160">
  <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" /></marker></defs>
  <rect x="20" y="45" width="150" height="70" rx="8" fill="#e7f5ff" />
  <text x="95" y="85" text-anchor="middle">Browser</text>
  <line x1="170" y1="80" x2="300" y2="80" stroke="currentColor" marker-end="url(#arrow)" />
  <rect x="300" y="45" width="150" height="70" rx="8" fill="#d3f9d8" />
  <text x="375" y="85" text-anchor="middle">Edge</text>
</svg>
```
</SvgFigure>
```

`id` must be document-unique and use letters, digits, `_`, and `-`. `label` is required; use `description` when the visual needs a longer accessible explanation. `caption` is visible context. The SVG is parsed with `DOMParser`, restricted to a presentation/geometry allowlist, stripped of authored dimensions for responsiveness, and has IDs/references prefixed per figure. Scripts, event handlers, foreign content, animation elements, external links/images, styles, and non-fragment URLs are rejected. Keep essential conclusions in prose or the caption rather than encoding them only visually.

SVG figures require a finite `viewBox` with positive dimensions. Internal IDs must be unique, must not use the reserved `title` or `description` names, and fragment references must resolve within the figure. A failed figure preserves report prose and renders its label, description, and caption with `data-figure-error`; it also emits `zenyr:figure-error` for diagnostics. Treat this event or marker as a verification failure.

`OssLicenseFooter` is also built in. If not authored explicitly, exactly one is appended to the report. Its click-triggered Mantine popover lists the complete production dependency closure resolved from `bun.lock`, including transitive runtime packages, fonts, and vendored mdxcn, while explicitly excluding development-only tools and report content. `bun run build` regenerates `src/oss-licenses.ts` from the lockfile, installed package license metadata, and the pinned mdxcn source; do not edit the inventory manually.


### Document content-source notices

Runtime packages and document provenance are distinct. Pass optional `documentLicenses` to `mountDocument`; every field is inert text except `projectUrl`, which must be HTTPS. Entries are merged with and deduplicated against the runtime inventory.

```js
Zenyr.report.mountDocument({
  root: "#root",
  source: "#doc",
  documentLicenses: [{
    name: "Acme icon set",
    version: "2026-08",
    license: "CC-BY-4.0",
    projectUrl: "https://example.com/icons",
    use: "Icons adapted in the service map",
  }],
});
```

`SvgFigure` does **not** imply diagram-design provenance by itself: ordinary hand-authored SVG must not produce a false notice. Mark only figures actually derived from the diagram-design skill or its design system with `source="diagram-design"`. The runtime then adds the built-in `diagram-design` 2.3.1 / MIT content-source notice once, regardless of how many marked figures occur. Reports without a marked figure do not list it. An explicitly authored `<OssLicenseFooter />` still suppresses auto-append, so exactly one footer is rendered.
