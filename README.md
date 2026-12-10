# cvp-markdown

[한국어](README.ko.md)

A Markdown engine for React, published as
[`@cvprun/markdown`](https://www.npmjs.com/package/@cvprun/markdown): a dependency-free parser, a
read-only renderer, a slide deck presenter and a visual / source editor. The repository also holds a
server-less demo app built on it. Drop `.md` files into the demo to read, edit and present them in
your browser. Files never leave your device.

## Demo app

```sh
./npm ci
./dev            # http://localhost:48941
```

- **Files**: `.md` · `.markdown` · `.txt`, plus the images they use (PNG · JPEG · WebP · GIF · SVG).
  Drop them anywhere in the window (folders work too) or pick them with **Add files**. The file name
  without its extension becomes the document title, and images are matched by file name
- **Samples**: with nothing open, pick a sample set: a Markdown tour (three linked documents and an
  image), a slide deck, or a public domain chapter (_Alice's Adventures in Wonderland_, Chapter I)
- **Modes**: **View** (with a table of contents), **Visual editor** (edit one block at a time; `/`
  opens the block menu with math, diagram and badge dialogs) and **Source editor** (with a live
  preview on wide screens)
- **Wiki links**: `[[Title]]` opens the document with that title. Links to missing documents are
  shown in red and offer to create the page
- **Present**: shows the document as slides (`---` separates them) with pen, highlighter, laser,
  zoom, overview and a presenter view in a new window. Keep the ink when you finish, and the next
  presentation starts with it
- **Memory only**: work lives in the tab. **Export** downloads the open document as `<title>.md`.
  If you have unexported changes, the browser asks before you close or reload

## Library

```sh
npm i @cvprun/markdown react react-dom i18next react-i18next sonner
```

Parse only (no React, no DOM; runs on servers and in workers):

```ts
import {MARKDOWN_PRESETS, collectHeadings, parseMarkdown} from '@cvprun/markdown';

const blocks = parseMarkdown(source);
const toc = collectHeadings(blocks);
const chat = parseMarkdown(message, MARKDOWN_PRESETS.chat); // no wiki links, badges, directives
```

Render, present and edit:

```tsx
import {useState} from 'react';

import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import {Toaster} from 'sonner';

import {MarkdownVisualEditor} from '@cvprun/markdown/editor';
import {MarkdownView, markdownI18n} from '@cvprun/markdown/react';
import {SlideDeck} from '@cvprun/markdown/slides';
import '@cvprun/markdown/style.css';

// 1. Register the library strings (namespace `cvpMarkdown`, en · ko).
void i18n.use(initReactI18next).init({
  lng: 'en',
  resources: {
    en: {[markdownI18n.ns]: markdownI18n.resources.en},
    ko: {[markdownI18n.ns]: markdownI18n.resources.ko},
  },
});

// 2. Use the components.
export function Page({initial}: {initial: string}) {
  const [source, setSource] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [presenting, setPresenting] = useState(false);
  return (
    <>
      <button onClick={() => setEditing(!editing)}>Edit</button>
      <button onClick={() => setPresenting(true)}>Present</button>
      {editing ? (
        <MarkdownVisualEditor value={source} onChange={setSource} />
      ) : (
        <MarkdownView markdown={source} headingAnchors />
      )}
      {presenting && (
        <SlideDeck markdown={source} onClose={() => setPresenting(false)} />
      )}
      <Toaster />
    </>
  );
}
```

| Entry point               | Contents                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `@cvprun/markdown`        | Parser, options and presets, headings, wiki links, highlighter, diagram and LaTeX parsers |
| `@cvprun/markdown/react`  | `MarkdownView`, `CodeBlock`, `DiagramView`, `MathView`, `Badge`, `markdownI18n`           |
| `@cvprun/markdown/slides` | `SlideDeck`, `SlidesSyntaxHelp`, ink types and helpers                                    |
| `@cvprun/markdown/editor` | `MarkdownVisualEditor`, `MarkdownTextEditor`, math / diagram / badge dialogs              |

**CSS** comes in two forms. Without Tailwind, import the compiled `@cvprun/markdown/style.css`. With
Tailwind v4, import `@cvprun/markdown/theme.css` from your own CSS and add
`@source "../node_modules/@cvprun/markdown/dist-lib";` so the library classes are generated once
with yours. Dark mode follows `<html class="dark">`.

The full reference (options, props, strings, CSS) is in [docs/guides/api.md](docs/guides/api.md)
(Korean).

## Repository layout

| Path              | Contents                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`            | The npm library. `./run build:lib` builds it into `dist-lib/`                                                                               |
| `demo/`           | The demo app. `./build` builds it into `dist/`                                                                                              |
| `e2e-tests/`      | Playwright tests of the built demo app (`files/` holds the test files)                                                                      |
| `public/samples/` | Demo samples and their licenses                                                                                                             |
| `docs/guides/`    | [API](docs/guides/api.md) · [demo app](docs/guides/demo-app.md) · [publishing](docs/guides/publishing.md) · [origin](docs/guides/origin.md) |

## Scripts

| Command               | What it does                                                                     |
| --------------------- | -------------------------------------------------------------------------------- |
| `./dev`               | Demo app dev server (port 48941)                                                 |
| `./build`             | Type check and build the demo app into `dist/`                                   |
| `./run build:lib`     | Build the library into `dist-lib/` (ESM, types, CSS)                             |
| `./run preview`       | Serve `dist/` with `wrangler pages dev` (port 48951, same headers as production) |
| `./lint` · `./format` | ESLint · Prettier                                                                |
| `./test`              | Vitest (library and demo)                                                        |
| `./e2e`               | Playwright against `dist/` served by `wrangler pages dev`                        |
| `./run pack:check`    | Check the npm package (publint, attw, tarball, smoke install)                    |
| `./run storybook:dev` | Storybook of the library components (port 6031)                                  |
| `./check-all.sh`      | Everything above, in the CI order                                                |

The `./node` · `./npm` · `./npx` wrappers install the pinned Node.js version (`.node-version`) inside
the repository on first use.

## Deploying the demo app

The demo app is a static site. Connect this repository to Cloudflare Pages with the `React (Vite)`
preset.

| Setting          | Value           |
| ---------------- | --------------- |
| Build command    | `npm run build` |
| Output directory | `dist`          |
| Node.js version  | `.node-version` |

Response headers (Content Security Policy and others) are in `public/_headers`.

## Publishing

Push a version tag (`0.1.0`, no `v`) equal to the `version` in `package.json`, and `.github/workflows/publish.yml` runs
every check and publishes to npm with Trusted Publishing. See
[docs/guides/publishing.md](docs/guides/publishing.md).

## License

[MIT](LICENSE). The demo samples in `public/samples/` follow their own terms (CC0 1.0 and public
domain): see [public/samples/LICENSES.md](public/samples/LICENSES.md).
