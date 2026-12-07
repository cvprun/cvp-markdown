# cvp-markdown

[English](README.md)

React 용 마크다운 엔진. [`@cvprun/markdown`](https://www.npmjs.com/package/@cvprun/markdown) 으로 낸다: 의존성
없는 파서 · 읽기 전용 렌더러 · 슬라이드 발표 화면 · 비주얼 / 원문 편집기. 이 저장소에는 그 위에 만든 서버 없는
데모 앱도 있다. `.md` 파일을 데모에 끌어다 놓으면 브라우저에서 보고 · 고치고 · 발표한다. 파일은 기기 밖으로
나가지 않는다.

> 만드는 중이다. 파서 · 렌더러 · 슬라이드 · 편집기를 옮기고 있다.

## 데모 앱

```sh
./npm ci
./dev            # http://localhost:48941
```

## 라이브러리

```sh
npm i @cvprun/markdown
```

## 스크립트

| 명령                  | 하는 일                                                 |
| --------------------- | ------------------------------------------------------- |
| `./dev`               | 데모 앱 개발 서버(포트 48941)                           |
| `./build`             | 타입 검사와 데모 앱 빌드(`dist/`)                       |
| `./run build:lib`     | 라이브러리 빌드(`dist-lib/`)                            |
| `./lint` · `./format` | ESLint · Prettier                                       |
| `./test`              | Vitest(라이브러리 · 데모)                               |
| `./e2e`               | `dist/` 를 `wrangler pages dev` 로 띄운 Playwright      |
| `./run pack:check`    | npm 패키지 점검(publint · attw · tarball · 스모크 설치) |
| `./run storybook:dev` | Storybook(포트 6031)                                    |
| `./check-all.sh`      | 위 모두를 CI 순서로                                     |

## 라이선스

[MIT](LICENSE)
