# Badges and Directives

Back to the [[Markdown Tour]].

## Badges

A badge is `:badge[label|message|color]`:

:badge[build|passing|brightgreen] :badge[version|0.1.0|blue] :badge[license|MIT|purple] :badge[coverage|87%|yellow]

Colors are names (`blue`, `green`, `red`, `orange`, `purple`, `pink`, `cyan`, `gray`, …) or hex codes such as :badge[hex|#0ea5e9|#0ea5e9].

## Directives

A block directive is a line like `::name{key=value}`. The host application decides what each name draws. This demo registers none, so the line below shows a notice instead of an embed:

::chart{source=sales.csv type=bar}

Applications pass `directiveRenderers` to `MarkdownView` to draw their own embeds, and `extraSlashCommands` to the visual editor to insert them.

## Turning syntax off

`parseMarkdown(source, options)` and `MarkdownView` take options to switch syntax off, for example for chat messages:

```ts
import {MARKDOWN_PRESETS, parseMarkdown} from '@cvprun/markdown';

parseMarkdown(':badge[a|b|blue] and [[Home]]', MARKDOWN_PRESETS.chat);
// badges and wiki links stay plain text
```
