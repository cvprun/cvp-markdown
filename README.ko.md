# cvp-markdown

[English](README.md)

React 용 마크다운 엔진. [`@cvprun/markdown`](https://www.npmjs.com/package/@cvprun/markdown) 으로 낸다: 의존성
없는 파서 · 읽기 전용 렌더러 · 슬라이드 발표 화면 · 비주얼 / 원문 편집기. 이 저장소에는 그 위에 만든 서버 없는
데모 앱도 있다. `.md` 파일을 데모에 끌어다 놓으면 브라우저에서 보고 · 고치고 · 발표한다. 파일은 기기 밖으로
나가지 않는다.

## 데모 앱

```sh
./npm ci
./dev            # http://localhost:48941
```

- **파일**: `.md` · `.markdown` · `.txt` 와 문서가 쓰는 그림(PNG · JPEG · WebP · GIF · SVG). 창 어디에나 놓거나
  (폴더도 된다) **파일 추가** 로 고른다. 파일 이름에서 확장자를 뺀 것이 문서 제목이고, 그림은 파일 이름으로 찾는다
- **견본**: 아무것도 열지 않았으면 견본을 골라 바로 시작한다. 문법 둘러보기(위키링크로 이은 문서 셋과 그림 하나) ·
  슬라이드 덱 · 공개 도메인 글(『Alice's Adventures in Wonderland』 1 장)
- **방식**: **보기**(목차가 있다) · **비주얼 편집**(블록 하나씩 고친다. `/` 로 블록 메뉴를 열어 수식 · 다이어그램 ·
  배지 대화상자를 쓴다) · **원문 편집**(넓은 화면에서는 미리보기가 옆에 있다)
- **위키링크**: `[[제목]]` 은 그 제목의 문서를 연다. 없는 문서를 가리키는 링크는 붉게 보이고, 누르면 새로 만들지
  묻는다
- **발표**: 문서를 슬라이드(`---` 로 나눈다)로 보인다. 펜 · 형광펜 · 레이저 · 확대 · 개요 · 새 창의 발표자 보기가
  있다. 마칠 때 잉크를 유지하면 다음 발표가 그 잉크로 시작한다
- **메모리만**: 작업은 탭 안에만 있다. **내보내기** 가 지금 문서를 `<제목>.md` 로 내려받는다. 내보내지 않은 변경이
  있으면 닫거나 새로 고칠 때 브라우저가 먼저 묻는다

## 라이브러리

```sh
npm i @cvprun/markdown react react-dom i18next react-i18next sonner
```

파서만 쓰기(React · DOM 이 없어 서버와 워커에서도 돈다):

```ts
import {MARKDOWN_PRESETS, collectHeadings, parseMarkdown} from '@cvprun/markdown';

const blocks = parseMarkdown(source);
const toc = collectHeadings(blocks);
const chat = parseMarkdown(message, MARKDOWN_PRESETS.chat); // 위키링크 · 배지 · 디렉티브를 읽지 않는다
```

그리기 · 발표 · 편집:

```tsx
import {useState} from 'react';

import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import {Toaster} from 'sonner';

import {MarkdownVisualEditor} from '@cvprun/markdown/editor';
import {MarkdownView, markdownI18n} from '@cvprun/markdown/react';
import {SlideDeck} from '@cvprun/markdown/slides';
import '@cvprun/markdown/style.css';

// 1. 라이브러리 문구를 등록한다(이름 공간 `cvpMarkdown`, ko · en).
void i18n.use(initReactI18next).init({
  lng: 'ko',
  resources: {
    ko: {[markdownI18n.ns]: markdownI18n.resources.ko},
    en: {[markdownI18n.ns]: markdownI18n.resources.en},
  },
});

// 2. 부품을 쓴다.
export function Page({initial}: {initial: string}) {
  const [source, setSource] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [presenting, setPresenting] = useState(false);
  return (
    <>
      <button onClick={() => setEditing(!editing)}>편집</button>
      <button onClick={() => setPresenting(true)}>발표</button>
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

| 진입점                    | 내용                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `@cvprun/markdown`        | 파서 · 옵션과 프리셋 · 목차 · 위키링크 · 코드 강조 · 다이어그램과 LaTeX 해석기       |
| `@cvprun/markdown/react`  | `MarkdownView` · `CodeBlock` · `DiagramView` · `MathView` · `Badge` · `markdownI18n` |
| `@cvprun/markdown/slides` | `SlideDeck` · `SlidesSyntaxHelp` · 잉크 타입과 도우미                                |
| `@cvprun/markdown/editor` | `MarkdownVisualEditor` · `MarkdownTextEditor` · 수식 · 다이어그램 · 배지 대화상자    |

**CSS** 는 두 길이 있다.

- Tailwind 를 쓰지 않으면 컴파일한 `@cvprun/markdown/style.css` 를 가져온다
- Tailwind v4 를 쓰면 자기 CSS 에서 `@cvprun/markdown/theme.css` 를 가져오고
  `@source "../node_modules/@cvprun/markdown/dist-lib";` 를 더한다. 라이브러리의 클래스가 자기 것과 함께 한 번만
  만들어진다

어두운 화면은 `<html class="dark">` 를 따른다. 옵션 · prop · 문구 · CSS 의 자세한 것은
[docs/guides/api.md](docs/guides/api.md) 에 있다.

## 저장소 구조

| 경로              | 내용                                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`            | npm 라이브러리. `./run build:lib` 가 `dist-lib/` 로 만든다                                                                              |
| `demo/`           | 데모 앱. `./build` 가 `dist/` 로 만든다                                                                                                 |
| `e2e-tests/`      | 빌드한 데모 앱의 Playwright 시험(`files/` 에 시험 파일)                                                                                 |
| `public/samples/` | 데모 견본과 그 라이선스                                                                                                                 |
| `docs/guides/`    | [API](docs/guides/api.md) · [데모 앱](docs/guides/demo-app.md) · [게시](docs/guides/publishing.md) · [이식 기준](docs/guides/origin.md) |

## 스크립트

| 명령                  | 하는 일                                                                 |
| --------------------- | ----------------------------------------------------------------------- |
| `./dev`               | 데모 앱 개발 서버(포트 48941)                                           |
| `./build`             | 타입 검사와 데모 앱 빌드(`dist/`)                                       |
| `./run build:lib`     | 라이브러리 빌드(`dist-lib/`: ESM · 타입 선언 · CSS)                     |
| `./run preview`       | `dist/` 를 `wrangler pages dev` 로 띄운다(포트 48951, 배포와 같은 헤더) |
| `./lint` · `./format` | ESLint · Prettier                                                       |
| `./test`              | Vitest(라이브러리 · 데모)                                               |
| `./e2e`               | `dist/` 를 `wrangler pages dev` 로 띄운 Playwright                      |
| `./run pack:check`    | npm 패키지 점검(publint · attw · tarball · 스모크 설치)                 |
| `./run storybook:dev` | 라이브러리 부품의 Storybook(포트 6031)                                  |
| `./check-all.sh`      | 위 모두를 CI 순서로                                                     |

`./node` · `./npm` · `./npx` 래퍼는 처음 쓸 때 고정한 Node.js 버전(`.node-version`)을 저장소 안에 설치한다.

## 데모 앱 배포

데모 앱은 정적 사이트다. Cloudflare Pages 에서 이 저장소를 `React (Vite)` 프리셋으로 잇는다.

| 설정         | 값              |
| ------------ | --------------- |
| 빌드 명령    | `npm run build` |
| 출력 폴더    | `dist`          |
| Node.js 버전 | `.node-version` |

응답 헤더(Content Security Policy 등)는 `public/_headers` 에 있다.

## 게시

`package.json` 의 `version` 과 같은 태그(`0.1.0` 처럼 `v` 없이)를 밀면 `.github/workflows/publish.yml` 이 모두 점검한 뒤 Trusted
Publishing 으로 npm 에 게시한다. [docs/guides/publishing.md](docs/guides/publishing.md) 를 본다.

## 라이선스

[MIT](LICENSE). `public/samples/` 의 견본은 각자의 조건(CC0 1.0 · 공개 도메인)을 따른다
([public/samples/LICENSES.md](public/samples/LICENSES.md)).
