# 데모 앱

`demo/` 는 라이브러리를 쓰는 서버 없는 정적 웹 앱이다. 마크다운 파일을 끌어다 놓으면 브라우저 메모리에서 보고 ·
고치고 · 발표하며, 고친 문서는 `.md` 로 내려받는다. 새로 고치면 작업이 사라진다.

## 구조

| 자리                             | 내용                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `demo/App.tsx`                   | 화면 하나(라우터 없음). 위 띠 · 빈 화면 또는 작업 화면 · 발표 · 지우기 확인 · 놓기 덮개 · 토스트를 조립한다                |
| `demo/store/documents.ts`        | 메모리 스토어. 문서(`{id, title, source, ink, dirty}`) · 그림(`{name, url}`) · 열린 문서. `useSyncExternalStore` 로 읽는다 |
| `demo/intake/`                   | 파일 받기(`ingest.ts`) · 견본 목록(`samples.ts`) · 견본 받기(`demo-samples.ts`)                                            |
| `demo/screens/Workspace.tsx`     | 문서 목록 · 방식(보기 · 비주얼 편집 · 원문 편집) · 목차 · 위키링크 이동 · 삽입 대화상자. 처음 문서를 열 때 늦게 읽는다     |
| `demo/screens/Present.tsx`       | `SlideDeck` 을 화면 전체에 그리고 잉크를 문서에 둔다. 처음 발표할 때 늦게 읽는다                                           |
| `demo/screens/InsertDialogs.tsx` | 수식 · 다이어그램 · 배지 대화상자의 값을 들고 마크다운 조각을 만든다(`snippets.ts` 가 문서 끝에 붙인다)                    |
| `demo/chrome/`                   | 위 띠 · 빈 화면 · 견본 카드 · 놓기 · 내려받기 · 테마 · 떠나기 확인 · 지우기 확인 · 없는 문서 만들기 확인                   |
| `demo/ui/`                       | 단추 · 대화상자 · 입력 칸 · 선택 상자(라이브러리의 `ui/` 는 공개 진입점이 아니라 데모가 사본을 둔다)                       |
| `demo/i18n/`                     | 데모 문구(`demo` 이름 공간, ko · en)와 라이브러리 문구 묶음(`markdownI18n`) 등록                                           |

## 흐름

1. 파일을 놓거나(창 어디든, 폴더도) "파일 추가" 로 고른다
2. `ingest.ts` 가 파일을 가른다. `.md` · `.markdown` · `.txt` 는 문서, `png · jpg · jpeg · webp · gif · svg` 는 그림,
   나머지는 모르는 형식이라 건너뛰고 알린다(숨김 파일은 알리지 않는다)
3. 문서 제목은 파일 이름에서 확장자를 뺀 것이다. 같은 제목(위키링크와 같은 규칙 `wikiTitleKey`, 대소문자 무시)이 이미
   있으면 건너뛰고 알린다. 글자는 앞머리의 BOM 을 떼고 줄바꿈을 `\n` 으로 맞춘다
4. 그림은 `URL.createObjectURL` 로 메모리에 둔다. 문서의 그림 주소(`![](images/a.png)`)는 폴더 · `./` · 질의 문자열을
   떼고 파일 이름으로 찾는다(`resolveImageSrc`). 못 찾으면 원래 주소를 두는데, CSP 가 바깥 주소를 막으므로 대체
   글자가 보인다
5. 문서를 고치면 `dirty` 가 켜지고 목록에 점이 보인다. 이 동안 탭을 닫거나 새로 고치면 브라우저가 묻는다.
   "내보내기" 가 지금 문서를 `<제목>.md` 로 내려받고 그 문서의 `dirty` 를 끈다
6. 위키링크는 있는 문서면 그 문서를 연다. 없는 문서는 끊어진 링크(붉은 점선)로 보이고, 누르면 그 제목의 새 문서를
   만들지 묻는다. 새 문서는 내보내기 전까지 `dirty` 다
7. "발표" 는 `SlideDeck` 을 연다. 마칠 때 잉크를 유지하면 문서의 `ink` 에 두고 다음 발표가 그 잉크로 시작한다.
   N 키로 발표자 보기(새 창)를 연다

## 위 띠

왼쪽의 CVP 로고는 <https://www.cvp.run> 을 새 탭으로 연다(데모의 작업을 잃지 않게). 문서가 있으면 "내보내기" ·
"모두 지우기" 가 보인다. 오른쪽의 언어 · 테마는 아이콘만 보이는 선택 상자(Radix Select)이고 저장소 링크는 GitHub
마크다(Octicons, MIT, `demo/chrome/Switchers.tsx`).

탭 아이콘(`public/favicon.svg`)은 app.cvp.run 의 `favicon.svg` 에 이 라이브러리의 배지(회색 바탕의 Markdown 표시)를
얹은 것이다. 배지의 색과 그림은 `cvp-*` 라이브러리마다 달라 데모를 여럿 열어도 탭에서 구분된다.

## 견본

문서가 없으면 빈 화면이 "견본으로 해 보기" 카드를 보인다. 카드를 고르면 `public/samples/` 의 파일을 같은 출처에서
받아(`fetch`) `File` 로 만든 뒤 놓은 파일과 같은 길(`ingestFiles`)로 넣는다. 그래서 CSP 는 `connect-src 'self'` 로
충분하다. 받는 동안 카드가 돌고 다른 카드는 막히며, 받지 못하면 토스트로 알린다.

| 묶음           | 파일                                                                       | 라이선스    |
| -------------- | -------------------------------------------------------------------------- | ----------- |
| 문법 둘러보기  | `tour/` 문서 셋(위키링크로 잇는다)과 그림 `cvp-chart.svg`                  | CC0 1.0     |
| 슬라이드 덱    | `deck/Slide Deck Tour.md`(앞머리 · 레이아웃 · 두 칼럼 · 전환 · 노트)       | CC0 1.0     |
| 공개 도메인 글 | `alice/Down the Rabbit-Hole.md`(『Alice's Adventures in Wonderland』 1 장) | 공개 도메인 |

출처와 바꾼 것은 `public/samples/LICENSES.md` 에 있다. 카드는 묶음 이름 · 설명(데모 문구) · 문서 수 · 크기와 출처
링크를 보인다. 받기(`demo-samples.ts`)와 카드(`SamplePicker.tsx`)는 cvp-labeling-timeseries 의 것에서 미리보기 그림을
빼고 이름을 번역하도록 고쳤다. `demo/intake/samples.test.ts` 가 목록의 파일이 있고 크기 합이 맞는지 본다. 견본 파일은
Prettier 가 보지 않는다(`.prettierignore`). 라이브러리 빌드는 `public/` 을 옮기지 않으므로 npm 패키지에는 들어가지
않는다.

## 경계

| 자리         | 가져올 수 있는 것                                                       |
| ------------ | ----------------------------------------------------------------------- |
| `src/`       | `@/…`(자기 `src/`)와 npm 패키지                                         |
| `demo/`      | `~/…`(자기 `demo/`) · `@cvprun/markdown` 과 그 공개 진입점 · npm 패키지 |
| `e2e-tests/` | Playwright 와 Node 내장 모듈                                            |

ESLint `no-restricted-imports` 가 편집 중에 알리고, `src/boundary.test.ts` 가 동적 `import()` · `new URL()` ·
`vi.mock()` 의 경로까지 본다. 파서 진입점(`src/index.ts`)에서 닿는 모듈은 `src/lib/` · `src/types/` 에만 있고 npm
패키지 · DOM 전역을 쓰지 않는다는 것도 같은 시험이 본다. 데모는 패키지 이름으로만 라이브러리를 가져오므로 공개
진입점에 없는 것은 쓰지 못한다. 개발 · 빌드에서는 `scripts/package-info.mjs` 의 별칭이 패키지 이름을 `src/` 로 잇는다.

## 덩어리

첫 화면(빈 화면)은 React(~220 kB) · 선택 상자(~100 kB) · 데모 코드와 i18next · sonner(~200 kB)를 받는다. 작업 화면
(렌더러 · 편집기, ~35 kB)은 처음 문서를 열 때, 발표 화면(~145 kB)은 처음 발표할 때 받는다. 덩어리를 나누지 않으면
첫 덩어리가 Vite 의 500 kB 경고에 닿아(~508 kB) `package.json` 의 `config.demoChunks` 로 선택 상자(`select`:
`@radix-ui/react-select` · `@radix-ui/react-popper` · `@floating-ui`)를 뗀다. 덩어리를 하나라도 떼면 React 도 따로
떨어진다(`scripts/package-info.mjs`). `vite.config.ts` 는 뼈대(cvp-labeling-timeseries)와 같은 파일이다.

## 부수 효과

루트 `package.json` 의 `"sideEffects": ["**/*.css"]` 는 라이브러리 소비자를 위한 값이다. 데모 파일까지
부수 효과가 없다고 읽히면 데모 빌드가 비어 버리므로 `demo/package.json` 이 `"sideEffects": true` 로 덮는다.

## 헤더

`public/_headers` 가 Cloudflare Pages 의 응답 헤더다. CSP 는 `img-src 'self' blob: data:` 로 받은 그림(object URL)만
허락하고 바깥 그림 주소(`https:`)는 막는다. 데모는 바깥과 통신하지 않는다. 발표 화면의 인쇄용 `<style>` 은
`style-src 'unsafe-inline'` 으로 허락된다. 발표자 보기는 같은 출처의 빈 창이라
`Cross-Origin-Opener-Policy: same-origin` 에 막히지 않는다. `./dev` 는 이 파일을 쓰지 않으므로 E2E 는
`npm run preview`(`wrangler pages dev dist`)로 띄운 결과를 본다.

## E2E

`e2e-tests/markdown.spec.ts` 가 빈 화면 · 파일 놓기와 그리기 · 위키링크와 그림 · 비주얼 편집과 수식 넣기 · 원문
편집과 미리보기 · 발표와 잉크 유지 · 발표자 보기 · 내보내기 · 견본 열기를 본다. 준비물은 `e2e-tests/files/`(문서
넷 · 그림 하나)다. 모든 시험이 콘솔 오류 · 경고 · CSP 위반 0 을 본다(`e2e-tests/fixtures.ts`).
