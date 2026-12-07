# 이식 기준

이 라이브러리의 코드는 office.cvp.run(비공개 저장소)의 위키 마크다운 엔진에서 옮겼다. 같은 엔진이 office 와 이
저장소 두 곳에 있으므로, 뒤에 office 가 이 패키지를 받아 쓰도록 바꿀 때 아래 기준으로 차이를 따진다.

## 기준 커밋

| 저장소                              | 커밋      | 쓴 것                                         |
| ----------------------------------- | --------- | --------------------------------------------- |
| office.cvp.run                      | `10d92d0` | 파서 · 순수 모듈 · 렌더러 · 슬라이드 · 편집기 |
| files.cvp.run                       | `c7b1b7e` | 파서 사본과 시험(프리셋 `wiki` 의 근거)       |
| chat.cvp.run                        | `a41e0a9` | 파서 사본과 시험(프리셋 `chat` 의 근거)       |
| meet.cvp.run                        | `34e06f5` | 파서 사본과 시험(프리셋 `plain` 의 근거)      |
| cvp-labeling-timeseries(공개, 뼈대) | `b22c100` | 도구 · 빌드 · CI · 데모 틀                    |

## 경로 대응

office 의 경로는 `src/` 아래다.

| office                                                            | 이 저장소                                      |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| `shared/wiki/markdown.ts`                                         | `src/lib/markdown.ts`                          |
| `shared/wiki/links.ts`                                            | `src/lib/links.ts`                             |
| `react-app/lib/markdown-highlight.ts`                             | `src/lib/markdown-highlight.ts`                |
| `react-app/lib/mermaid-lite.ts`                                   | `src/lib/mermaid-lite.ts`                      |
| `react-app/lib/latex.ts`                                          | `src/lib/latex.ts`                             |
| `react-app/lib/slide-ink.ts`                                      | `src/lib/slide-ink.ts`                         |
| `shared/types/wiki.ts`(덱 · 슬라이드 · 잉크)                      | `src/types/slides.ts`                          |
| `react-app/constants/slideshow.ts`                                | `src/constants/slideshow.ts`                   |
| `react-app/components/wiki/MarkdownView.tsx` 등                   | `src/components/` (`WikiBadge` → `Badge`)      |
| `react-app/components/wiki/slides/`                               | `src/components/slides/`                       |
| `react-app/components/wiki/Wiki*Editor.tsx` · `*EditorDialog.tsx` | `src/components/editor/` (`Wiki` → `Markdown`) |
| `react-app/hooks/useSlideInk.ts` 등 넷                            | `src/hooks/`                                   |
| `react-app/components/ui/`(쓰는 것만)                             | `src/ui/`                                      |
| `react-app/lib/errors.ts`(`errorMessage`)                         | `src/lib/errors.ts`                            |
| `react-app/i18n/locales/*/common.json`(일부)                      | `src/i18n/locales/{ko,en}.json`                |

시험(`*.test.ts`)은 같은 폴더로 함께 옮겼다.

## 사본 사이의 차이

파서는 네 갈래로 자랐다(office ⊃ files ⊃ chat ⊃ meet). 이 저장소는 office 판을 옮기고 나머지 셋의 부분집합을
`MarkdownOptions` 로 낸다. `src/lib/markdown.presets.test.ts` 가 세 사본의 시험을 프리셋을 준 채로 실행한다.

| 사본  | 줄  | office 판과 다른 점                                                                     | 이 저장소에서                                                                                                                            |
| ----- | --- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| files | 855 | 슬라이드 덱 해석(`splitSlides` · `parseSlideDeck`) · 목차(`collectHeadings` 등)를 뺐다  | 프리셋 `wiki` 로 같은 동작. 덱 해석 · 목차는 남는다                                                                                      |
| files |     | 디렉티브 블록에 원문 줄 `raw` 가 있다(머리 주석에 없는 차이)                            | office 판에 더했다. 렌더러가 없는 디렉티브를 글자로 보일 때 쓴다                                                                         |
| chat  | 639 | 위키 전용 문법(위키링크 · 배지 · 디렉티브) · 슬라이드 문법(앞머리 · `::right::`)을 뺐다 | 프리셋 `chat`(`wikiLinks` · `badges` · `directives` · `slideSyntax` 끔)                                                                  |
| chat  |     | `safeHref`(`URL` 로 읽어 `http:` · `https:` · `mailto:` 만, 정규화한 주소를 돌려준다)   | `isSafeHref`(아래)                                                                                                                       |
| meet  | 487 | chat 판에서 수식을 더 뺐고 그림은 대체 글자로 바꾼다. 블록에 원문 줄 범위가 없다        | 프리셋 `plain`(`chat` + `math` 끔 · `images: 'alt'`). 줄 범위는 늘 있다                                                                  |
| meet  |     | `parseMarkdown` 이 `\r\n` · `\r` 을 `\n` 으로 바꾼다(머리 주석에 없는 차이)             | 옮기지 않았다. office 판도 meet 의 CRLF 시험을 통과한다(줄마다 `trim` 한다). 홀로 쓴 `\r` 을 줄바꿈으로 보면 줄 번호가 편집기와 어긋난다 |
| meet  |     | `safeHref`(정규식으로 `http(s)://` · `mailto:` 만)                                      | `isSafeHref`(아래)                                                                                                                       |

`isSafeHref`: office 의 `MarkdownView` 안에 있던 판정(`#…` · `http:` · `https:` · `mailto:`)을
`src/lib/markdown.ts` 로 옮겨 파서 진입점에서 내보낸다. 렌더러와 소비자가 같은 판정을 한 곳에서 쓴다. chat · meet 의
`safeHref` 와 다른 점은 문서 안 자리(`#…`)를 받는 것 하나다.

`markdown-highlight.ts` 는 office · files · chat · license 넷이 글자까지 같다. `mermaid-lite.ts` · `latex.ts` 는
office 와 files 가 같고 chat 만 다르다(이 저장소는 office 판이다).

## 옮기며 바꾼 것

- 가져오기 경로를 `@/…` 로 바꿨다(`../types/wiki` → `@/types/slides`, `@shared/types/wiki` → `@/types/slides`).
- `links.ts` 가 쓰던 `WIKI_LINK_KEY_MAX` · `WIKI_LINKS_PER_PAGE_MAX`(office 의 `shared/types/wiki.ts`)는
  `src/lib/links.ts` 에 두었다. 값은 같다.
- `parseMarkdown` · `parseInline` 에 `options?: MarkdownOptions` 를 더했다. 옵션이 없으면 office 의 동작과 같다.
- `constants/slideshow.ts` 는 `slide-ink.ts` 가 캔버스 크기(`SLIDE_WIDTH` · `SLIDE_HEIGHT`)를 읽으므로 파서와 함께
  옮겼다. 시험은 문구에 기대므로 발표 화면과 함께 옮긴다.
- 비공개 저장소의 문서 경로 · 결정 번호를 가리키는 주석을 지웠다.
- `markdown-highlight.test.ts` 의 셸 줄 시험 자료에서 호스트 이름을 예약 도메인(`example.com`)으로, UUID 를 지어낸
  값으로 바꿨다. 숫자로 시작하는 호스트 · UUID 라는 꼴은 같다.
- 문구는 `useI18n` 대신 `useMarkdownI18n`(이름 공간 `cvpMarkdown`)으로 읽는다. 키 이름(`wikiView.*` ·
  `wikiSlides.*` …)은 office 와 같다.
- `MarkdownView` 에 `options?: MarkdownOptions` 를 더했다. 안에 있던 링크 판정은 `isSafeHref` 를 쓴다.
- 발표자 보기의 벽시계는 office 의 `useFormatDateTime`(사용자 설정의 시간대 · 시간 형식) 대신 `SlideDeck` 의
  `formatClock?` 으로 받는다. 기본값은 `src/lib/clock.ts` 의 `defaultFormatClock`(브라우저 언어의 시 · 분)이다.
- `errorMessage` 에서 office 의 서버 오류(`ApiError`) 처리를 뺐다.
- 슬라이드 CSS(office `index.css` 의 위키 발표 슬라이드 부분)는 `src/styles/theme.css` 끝에 붙였다.
- 블록 편집기의 삽입 종류(`WikiInsertKind`)에서 `'grid'` 와 슬래시 메뉴의 그리드 항목을 뺐다. host 는
  `extraSlashCommands` 로 자기 항목(office 의 그리드 임베드 등)을 더한다.

## 옮기지 않은 것

| office 의 것                                        | 까닭 · 대신                                                                         |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 그리드 · 폼 임베드(`::grid` 렌더러 · 삽입 대화상자) | 서버 데이터에 기댄다. host 가 `directiveRenderers` · `extraSlashCommands` 로 붙인다 |
| 위키 페이지 화면(읽기 · 편집 · 저장 충돌 · 권한)    | 앱의 일이다. 데모 앱(`demo/`)이 메모리로 같은 흐름을 보인다                         |
| 사용자 설정의 시간 형식(`useFormatDateTime`)        | `SlideDeck` 의 `formatClock` 으로 받는다                                            |
| 서버 오류 문구(`ApiError` · `apiErrors.*`)          | `errorMessage` 는 오류 값에서 글자만 건진다                                         |
| 잉크 저장(`wiki_page_ink` 행)                       | `onSaveInk` 로 host 가 저장한다. 데모는 메모리에 둔다                               |

데모 앱 · 견본 · E2E 는 이 저장소에서 새로 썼다. 뼈대(cvp-labeling-timeseries)의 데모 틀(위 띠 · 놓기 · 테마 ·
떠나기 확인 · 견본 카드)을 고쳐 썼다.
