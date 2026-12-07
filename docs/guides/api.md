# API

`@cvprun/markdown` 는 진입점 넷으로 나뉜다. 쓰는 것만 가져오면 나머지는 번들에 들지 않는다.

| 진입점                    | 내용                                                                 | React       |
| ------------------------- | -------------------------------------------------------------------- | ----------- |
| `@cvprun/markdown`        | 파서 · 목차 · 위키링크 · 코드 강조 · 다이어그램 · 수식 해석기 · 타입 | 쓰지 않는다 |
| `@cvprun/markdown/react`  | 읽기 전용 렌더러(`MarkdownView` 등)와 문구 묶음(`markdownI18n`)      | 쓴다        |
| `@cvprun/markdown/slides` | 발표 화면(`SlideDeck`)과 문법 도움말                                 | 쓴다        |
| `@cvprun/markdown/editor` | 블록 편집기 · 원문 편집기 · 삽입 대화상자 셋                         | 쓴다        |

CSS 는 `@cvprun/markdown/style.css`(컴파일한 것) 또는 `@cvprun/markdown/theme.css`(Tailwind v4 원본)다. 아래 "CSS" 를 본다.

## 파서 (`@cvprun/markdown`)

파서 진입점은 React · DOM 을 쓰지 않는다. 서버(Workers · Node)와 웹 워커에서도 돈다.

```ts
import {
  collectHeadings,
  collectWikiLinkTargets,
  MARKDOWN_PRESETS,
  parseMarkdown,
} from '@cvprun/markdown';

const blocks = parseMarkdown(source); // 모든 문법
const chatBlocks = parseMarkdown(message, MARKDOWN_PRESETS.chat);
const toc = collectHeadings(blocks); // [{id, level, text}]
const links = collectWikiLinkTargets(blocks); // ['Home', 'Guide']
```

| 함수                                                                                | 내용                                                                                    |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `parseMarkdown(source, options?)`                                                   | 블록 목록(`MarkdownBlock[]`). 블록마다 원문 줄 범위(`sourceStart` · `sourceEnd`)가 있다 |
| `parseInline(source, options?)`                                                     | 줄 안 노드 목록(`InlineNode[]`)                                                         |
| `inlineToPlainText(nodes)`                                                          | 줄 안 노드를 맨 글자로                                                                  |
| `collectHeadings(blocks)`                                                           | 목차(`MarkdownHeading[]`). `id` 는 `MarkdownView` 의 `headingAnchors` 와 같다           |
| `headingSlug(text)`                                                                 | 제목 글자 → `#id`                                                                       |
| `isLeadingTitle(blocks, title)`                                                     | 첫 블록이 이 글과 같은 1단계 제목인가                                                   |
| `collectWikiLinkTargets(blocks)`                                                    | 문서가 가리키는 위키링크 제목                                                           |
| `wikiTitleKey(title)` · `extractWikiLinkKeys(source)`                               | 위키 제목을 견주는 키(앞뒤 공백을 떼고 소문자로). `existingTitles` 는 이 키의 집합이다  |
| `splitSlides(source)` · `parseSlideDeck(source)`                                    | 발표 덱으로 나누기 · 앞머리와 노트까지 읽기                                             |
| `isSafeHref(href)`                                                                  | 링크로 열어도 되는 주소인가(`#…` · `http:` · `https:` · `mailto:`)                      |
| `tokenizeCode(code, lang)` · `resolveLanguage(lang)` · `tokenizeMarkdownLine(line)` | 코드 강조 · 원문 편집기의 줄 강조                                                       |
| `parseDiagram(source)` · `DIAGRAM_TEMPLATES`                                        | Mermaid 의 부분집합(flowchart · sequenceDiagram) → 좌표가 계산된 모델                   |
| `parseLatex(tex)` · `LATEX_PALETTE`                                                 | LaTeX 의 부분집합 → 노드 트리                                                           |

### 옵션과 프리셋

`MarkdownOptions` 의 모든 값은 고를 수 있고, 주지 않으면 모두 켜진 것(`wiki`)이다.

| 옵션          | 기본     | 끄면                                                                        |
| ------------- | -------- | --------------------------------------------------------------------------- |
| `wikiLinks`   | `true`   | `[[제목]]` · `[[제목\|글자]]` 를 글자로 둔다                                |
| `badges`      | `true`   | `:badge[label\|message\|color]` 를 글자로 둔다                              |
| `directives`  | `true`   | `::name{key=value}` 블록을 글자로 둔다                                      |
| `math`        | `true`   | `$…$` · `$$…$$` 를 글자로 둔다                                              |
| `images`      | `'node'` | `'alt'` 이면 그림을 대체 글자의 text 노드로 둔다(바깥 주소를 부르지 않는다) |
| `slideSyntax` | `true`   | 슬라이드 앞머리 · `::right::` 를 문서 보기에서 숨기지 않는다                |

| 프리셋                   | 값                                                       | 쓰는 곳            |
| ------------------------ | -------------------------------------------------------- | ------------------ |
| `MARKDOWN_PRESETS.wiki`  | 모두 켬                                                  | 위키 · 문서        |
| `MARKDOWN_PRESETS.chat`  | `wikiLinks` · `badges` · `directives` · `slideSyntax` 끔 | 대화 메시지        |
| `MARKDOWN_PRESETS.plain` | `chat` + `math: false` · `images: 'alt'`                 | 바깥 글 · 미리보기 |

프리셋은 얼린 객체다. 고쳐 쓰려면 펼친다: `{...MARKDOWN_PRESETS.chat, math: false}`.

## 렌더러 (`@cvprun/markdown/react`)

```tsx
import {MarkdownView} from '@cvprun/markdown/react';

<MarkdownView
  markdown={source}
  existingTitles={new Set(pages.map(p => wikiTitleKey(p.title)))}
  onWikiLinkClick={title => navigate(title)}
  resolveImageSrc={src => imageUrl(src)}
  headingAnchors
/>;
```

| prop                 | 내용                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `markdown`           | 원문                                                                                                     |
| `options`            | `MarkdownOptions`(위)                                                                                    |
| `existingTitles`     | 있는 문서의 `wikiTitleKey` 집합. 주면 없는 문서를 가리키는 링크가 끊어진 링크로 보인다                   |
| `onWikiLinkClick`    | 위키링크를 누를 때(끊어진 링크도 부른다). 대상 제목을 받는다                                             |
| `resolveImageSrc`    | 그림 주소를 바꾼다(저장소의 상대 경로 → 인증한 URL 등)                                                   |
| `blockRenderers`     | 코드펜스 언어 → 컴포넌트(`{code}` 를 받는다). 기본으로 `math` · `latex` · `mermaid` 가 있다              |
| `directiveRenderers` | 디렉티브 이름 → 컴포넌트(`{params, sourceLine}` 을 받는다). 없는 이름은 "지원하지 않는 임베드" 로 보인다 |
| `headingAnchors`     | 제목에 목차 id 를 단다                                                                                   |
| `skipLeadingTitle`   | 첫 블록이 이 글과 같은 1단계 제목이면 그리지 않는다(화면 머리에 제목이 따로 있을 때)                     |

링크는 `isSafeHref` 를 통과한 것만 링크로 그린다. 따로 쓰는 부품: `CodeBlock`(`code` · `lang`) · `DiagramView`(`source`) ·
`MathView`(`tex` · `display`) · `Badge`(`label` · `message` · `color`).

## 발표 (`@cvprun/markdown/slides`)

```tsx
import {SlideDeck} from '@cvprun/markdown/slides';

{
  presenting && (
    <SlideDeck
      markdown={source}
      initialInk={page.ink}
      onSaveInk={ink => savePageInk(page.id, ink)}
      onClose={() => setPresenting(false)}
    />
  );
}
```

`SlideDeck` 은 화면 전체를 덮는다(`fixed inset-0`). 덱은 `---` 로 나누고, 슬라이드 맨 위의 앞머리(`layout` ·
`transition` · `background` · `image` · `class` · `fit`)로 꾸민다. 레이아웃은 `default` · `cover` · `section` ·
`center` · `two-cols`(`::right::` 로 칼럼을 나눈다) · `image-right` · `image-left` · `quote` · `end` 다. 슬라이드 끝의
HTML 주석은 발표자 노트다. `SlidesSyntaxHelp` 가 이 문법을 보인다.

| prop                                                        | 내용                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `markdown`                                                  | 덱 원문                                                                                     |
| `existingTitles` · `resolveImageSrc` · `directiveRenderers` | `MarkdownView` 와 같다                                                                      |
| `onClose`                                                   | 발표를 마칠 때                                                                              |
| `initialInk`                                                | 지난 발표에서 유지한 잉크. 처음 그릴 때 한 번만 읽는다                                      |
| `onSaveInk`                                                 | 마칠 때 "유지" 를 고르면 부른다(`null` 은 잉크가 비었다는 뜻). 주지 않으면 묻지 않고 버린다 |
| `formatClock`                                               | 발표자 보기의 벽시계 글자. 기본은 `defaultFormatClock`(브라우저 언어의 시 · 분)             |

키: →/Space 다음 · ← 이전 · O 개요 · P 펜 · H 형광펜 · E 지우개 · L 레이저 · Z 돋보기 · +/- 확대 · B/W 화면 가림 · N 발표자
보기(새 창) · F 전체 화면 · ? 단축키 도움말. 잉크는 960×540 논리 좌표로 두므로 창 크기가 달라도 같은 자리에 놓인다.
`inkByteSize` · `isInkEmpty` · `MAX_INK_BYTES` 로 저장 전에 크기를 볼 수 있다.

발표자 보기는 `window.open` 으로 연 같은 출처의 빈 창에 React 포털로 그린다. 부모 문서의 `<link rel="stylesheet">` ·
`<style>` 과 `<html>` · `<body>` 의 클래스를 새 창에 옮긴다. `adoptedStyleSheets` 로 붙인 CSS 는 옮기지 않는다.
브라우저가 팝업을 막으면 토스트로 알린다.

## 편집기 (`@cvprun/markdown/editor`)

```tsx
import {MarkdownVisualEditor} from '@cvprun/markdown/editor';

<MarkdownVisualEditor
  value={source}
  onChange={setSource}
  onRequestInsert={kind => openDialog(kind)}
  extraSlashCommands={[{key: 'chart', label: 'Chart', onSelect: openChartDialog}]}
/>;
```

| 부품                                                             | 내용                                                                                          |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `MarkdownVisualEditor`                                           | 문서를 블록으로 그리고, 누른 블록만 원문으로 고친다. 맨 아래 입력에서 `/` 로 블록 메뉴를 연다 |
| `MarkdownTextEditor`                                             | 줄 번호와 마크다운 줄 강조가 있는 원문 편집기(`value` · `onChange` · `readOnly`)              |
| `MathEditorDialog` · `DiagramEditorDialog` · `BadgeEditorDialog` | 삽입 대화상자. 값을 들지 않는다(값과 `on…Change` 를 host 가 준다)                             |

`MarkdownVisualEditor` 의 prop: `value` · `onChange` · `existingTitles` · `onWikiLinkClick` · `resolveImageSrc` ·
`directiveRenderers`(렌더러와 같다)와 아래.

| prop                 | 내용                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `onRequestInsert`    | 슬래시 메뉴의 수식 · 다이어그램 · 배지를 고를 때(`'math' \| 'diagram' \| 'badge'`). host 가 대화상자를 연다 |
| `hiddenInsertKinds`  | 슬래시 메뉴에서 감출 삽입 종류                                                                              |
| `extraSlashCommands` | 메뉴 끝에 더할 항목 `{key, label, icon?, onSelect}`. `/` 뒤의 글자를 `key` · `label` 과 맞춰 본다           |

대화상자가 넣는 조각은 host 가 만든다. 데모의 예: 수식 `$$\n${tex}\n$$`(줄 안이면 `$${tex}$`) · 다이어그램
` ```mermaid\n${source}\n``` ` · 배지 `:badge[${label}|${message}|${color}]`(`demo/screens/InsertDialogs.tsx`).

## 문구

렌더러 · 발표 · 편집기의 문구는 i18next 의 이름 공간 `cvpMarkdown` 에 있다(한국어 · 영어). host 의 i18next 에
`markdownI18n` 을 등록한다.

```ts
import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';

import {markdownI18n} from '@cvprun/markdown/react';

void i18n.use(initReactI18next).init({
  lng: 'en',
  resources: {
    en: {[markdownI18n.ns]: markdownI18n.resources.en},
    ko: {[markdownI18n.ns]: markdownI18n.resources.ko},
  },
});
```

문구를 바꾸려면 같은 이름 공간에 덮어쓸 키만 더한다: `i18n.addResourceBundle('en', markdownI18n.ns, {wikiSlides: {exit:
'Done'}}, true, true)`. 다른 언어는 `markdownI18n.resources.en` 을 옮겨 적어 등록한다.

발표 화면은 알림(팝업 막힘 · 잉크 저장 실패)을 `sonner` 의 `toast` 로 낸다. host 가 `<Toaster />` 를 한 번 그린다.

## CSS

- Tailwind 를 쓰지 않으면 컴파일한 `@cvprun/markdown/style.css` 를 가져온다
- Tailwind v4 를 쓰면 자기 CSS 에서 `@cvprun/markdown/theme.css` 를 가져오고
  `@source "../node_modules/@cvprun/markdown/dist-lib";` 를 더한다. 라이브러리의 클래스가 자기 것과 함께 한 번만
  만들어진다

```css
@import 'tailwindcss';
@import '@cvprun/markdown/theme.css';
@source '../node_modules/@cvprun/markdown/dist-lib';
```

두 파일 모두 화면 토큰(CSS 변수)과 발표 슬라이드의 CSS(타이포 · 레이아웃 · 전환)를 담는다. 어두운 화면은
`<html class="dark">` 를 따른다.

## 받쳐 주는 패키지

`react` · `react-dom`(19) · `i18next` · `react-i18next` · `sonner` 는 peer dependency 다. host 가 설치한다.
Radix UI · lucide-react · class-variance-authority · clsx · tailwind-merge 는 라이브러리가 함께 설치한다.
