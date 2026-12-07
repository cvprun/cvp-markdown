# Markdown Tour

This document walks through the syntax that `@cvprun/markdown` reads. Open it in the **visual editor** to edit one block at a time, or in the **source editor** to see the plain text beside a live preview.

See also [[Math and Diagrams]] and [[Badges and Directives]]. A link to a page that does not exist yet, such as [[Release Notes]], is shown in red; click it to create the page.

## Text

**Bold**, _italic_, ~~strikethrough~~, `inline code` and [an external link](https://www.cvp.run). Hard line breaks need two trailing spaces  
like this one.

> A blockquote can hold **formatting** and several lines.
>
> - and even a list

## Lists

1. Ordered lists count by themselves
2. Items can nest
   - unordered child
   - another child
3. Back to the top level

- [x] Task lists show checkboxes
- [ ] Open tasks stay unchecked

## Tables

| Feature        | Parser | Renderer | Editor |
| :------------- | :----: | :------: | -----: |
| Headings       |   ✓    |    ✓     |      ✓ |
| Wiki links     |   ✓    |    ✓     |      ✓ |
| Slides         |   ✓    |    ✓     |      — |

## Code

```ts
import {parseMarkdown} from '@cvprun/markdown';

const blocks = parseMarkdown('# Hello', {wikiLinks: false});
console.log(blocks.length);
```

```json
{"name": "@cvprun/markdown", "private": false}
```

## Images

Images come from the files you add. Drop `cvp-chart.svg` together with this document and the picture below finds it by file name:

![A small bar chart](cvp-chart.svg)

---

That is the whole tour. Continue with [[Math and Diagrams]].
