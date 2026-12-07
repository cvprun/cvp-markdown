import type {DemoSampleSet} from '~/intake/demo-samples';

/** 이 저장소에서 쓴 견본은 CC0 이다. 원본은 저장소의 `public/samples/` 다. */
const SAMPLES_SOURCE =
  'https://github.com/cvprun/cvp-markdown/tree/main/public/samples';

/**
 * 마크다운 데모 견본(`public/samples/`). 문법 둘러보기 · 발표 덱은 이 저장소에서 썼고(CC0 1.0), 공개 도메인 글은
 * 『Alice's Adventures in Wonderland』(Lewis Carroll, 1865)의 1 장을 마크다운으로 옮겼다(LICENSES.md).
 */
export const DEMO_SAMPLES: readonly DemoSampleSet[] = [
  {
    id: 'tour',
    files: [
      'tour/Markdown Tour.md',
      'tour/Math and Diagrams.md',
      'tour/Badges and Directives.md',
      'tour/cvp-chart.svg',
    ],
    bytes: 4_051,
    license: 'CC0 1.0',
    source: SAMPLES_SOURCE,
  },
  {
    id: 'deck',
    files: ['deck/Slide Deck Tour.md'],
    bytes: 1_162,
    license: 'CC0 1.0',
    source: SAMPLES_SOURCE,
  },
  {
    id: 'alice',
    files: ['alice/Down the Rabbit-Hole.md'],
    bytes: 11_583,
    license: 'Public domain',
    source: `${SAMPLES_SOURCE}/LICENSES.md`,
  },
];
