# CLAUDE.md

cvp-markdown: 마크다운 엔진 npm 라이브러리(`@cvprun/markdown`, `src/`)와 서버 없는 데모 앱(`demo/`). 공개
저장소다. 구조와 스크립트는 [README](README.ko.md) 를 본다.

## 명령어

`node`, `npm`, `npx` 대신 `./node`, `./npm`, `./npx` 를 쓴다(저장소 안의 Node 24).

"모두 통과" 는 `./check-all.sh` 의 모든 단계(format · lint · build · pack · storybook · test · e2e) 통과를 뜻한다.
시험 출력에 콘솔 블록(`stderr |` · `stdout |`)이 있으면 실패로 본다(`env -u AI_AGENT -u CLAUDECODE NO_COLOR=1 ./test run`).

`@radix-ui/*` 는 한꺼번에 올린다. 일부만 올리면 내부 패키지가 여러 벌 설치되어 메뉴 · 대화상자가 어긋난다
(`src/dependencies.test.ts` 가 잠금 파일을 본다. [게시](docs/guides/publishing.md) 의 "의존성").

## 두 결과물

| 결과물     | 명령                | 폴더        | 쓰는 곳                                                                      |
| ---------- | ------------------- | ----------- | ---------------------------------------------------------------------------- |
| 데모 앱    | `npm run build`     | `dist/`     | Cloudflare Pages(`React (Vite)` 프리셋)                                      |
| 라이브러리 | `npm run build:lib` | `dist-lib/` | npm(버전 태그 `0.1.0` → `.github/workflows/publish.yml`, Trusted Publishing) |

## 경계

- `src/`(라이브러리)는 `@/…`(자기 `src/`)와 npm 패키지만 가져온다. 상대 경로 · `~/…` · 자기 패키지 이름은 안 된다
- `demo/`(데모 앱)는 `~/…`(자기 `demo/`) · 자기 패키지 이름(공개 진입점) · npm 패키지만 가져온다
- 파서 진입점(`src/index.ts`)에서 닿는 모듈은 `src/lib/` · `src/types/` 에만 있고 npm 패키지 · DOM 전역을 쓰지 않는다
- ESLint 와 `src/boundary.test.ts` 가 지킨다
- 데모 앱의 데이터는 메모리에만 있다. 서버 호출을 더하지 않는다

## 진입점

| 진입점                    | 파일            | React                               |
| ------------------------- | --------------- | ----------------------------------- |
| `@cvprun/markdown`        | `src/index.ts`  | 쓰지 않는다. 서버 · 워커에서도 돈다 |
| `@cvprun/markdown/react`  | `src/react.ts`  | 렌더러 · 문구 묶음(`markdownI18n`)  |
| `@cvprun/markdown/slides` | `src/slides.ts` | 발표 화면                           |
| `@cvprun/markdown/editor` | `src/editor.ts` | 편집기 · 삽입 대화상자              |

공개 API 를 바꾸면 [docs/guides/api.md](docs/guides/api.md) 와 README 의 예제를 함께 고친다. 문구는 이름 공간
`cvpMarkdown` 의 `src/i18n/locales/{ko,en}.json` 에 있고, 데모의 문구는 `demo/i18n/locales/` 에 따로 있다. 파서는
office.cvp.run 의 엔진에서 옮겼다([이식 기준](docs/guides/origin.md)).

## 시험

- 라이브러리 시험은 `src/**/*.test.{ts,tsx}`, 데모 시험은 `demo/**/*.test.{ts,tsx}` 다(vitest 프로젝트 `lib` · `demo`)
- 문구 가드(`src/i18n/locales.test.ts` · `demo/i18n/locales.test.ts`)가 두 언어의 키가 같고, 코드가 쓰는 키가 있고,
  쓰지 않는 키가 없는지 본다. `src/i18n/ko-writing-style.test.ts` 가 한국어 문구의 표기를 본다
- 파서 옵션은 `src/lib/markdown.presets.test.ts` 가 다른 사본(files · chat · meet)의 시험을 프리셋으로 돌려 확인한다
- E2E(`e2e-tests/`)는 `dist/` 를 `wrangler pages dev` 로 띄워 돈다. 모든 시험이 콘솔 오류 · 경고 · CSP 위반 0 을 본다.
  준비물은 `e2e-tests/files/` 에 있다

## 글

- 커밋은 영어 Conventional Commits(제목 50자 이내)
- README.md 는 영어, README.ko.md · CLAUDE.md · docs/ 는 한국어(문어체 `~한다`)
- 공개 저장소다. 비밀 · 개인 이름 · 이메일 · 비공개 저장소의 경로를 넣지 않는다
- 견본(`public/samples/`)을 더하면 `LICENSES.md` 에 라이선스 · 출처를 적고 `demo/intake/samples.ts` 의 크기를 맞춘다
