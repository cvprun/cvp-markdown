# cvp-markdown

[한국어](README.ko.md)

A Markdown engine for React, published as
[`@cvprun/markdown`](https://www.npmjs.com/package/@cvprun/markdown): a dependency-free parser, a
read-only renderer, a slide deck presenter and a visual / source editor. The repository also holds a
server-less demo app built on it. Drop `.md` files into the demo to read, edit and present them in
your browser. Files never leave your device.

> Work in progress. The parser, renderer, slides and editor are being ported.

## Demo app

```sh
./npm ci
./dev            # http://localhost:48941
```

## Library

```sh
npm i @cvprun/markdown
```

## Scripts

| Command               | What it does                                                  |
| --------------------- | ------------------------------------------------------------- |
| `./dev`               | Demo app dev server (port 48941)                              |
| `./build`             | Type check and build the demo app into `dist/`                |
| `./run build:lib`     | Build the library into `dist-lib/`                            |
| `./lint` · `./format` | ESLint · Prettier                                             |
| `./test`              | Vitest (library and demo)                                     |
| `./e2e`               | Playwright against `dist/` served by `wrangler pages dev`     |
| `./run pack:check`    | Check the npm package (publint, attw, tarball, smoke install) |
| `./run storybook:dev` | Storybook (port 6031)                                         |
| `./check-all.sh`      | Everything above, in the CI order                             |

## License

[MIT](LICENSE)
