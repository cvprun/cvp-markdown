import {describe, expect, it} from 'vitest';

import {SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import {
  hashSlide,
  hitTestStroke,
  inkByteSize,
  isInkEmpty,
  pointSegmentDistance,
  restoreDeckInk,
  serializeDeckInk,
  simplifyPoints,
  strokePath,
  toLogicalPoint,
} from '@/lib/slide-ink';
import type {
  DeckInk,
  InkStroke,
  SlideSource,
  WikiPageInkDocument,
} from '@/types/slides';

const RECT = {left: 100, top: 50, width: 480, height: 270};

function stroke(
  points: InkStroke['points'],
  extra: Partial<InkStroke> = {}
): InkStroke {
  return {id: 's1', tool: 'pen', color: '#ef4444', width: 4, points, ...extra};
}

function slide(content: string): SlideSource {
  return {config: {layout: 'default', raw: {}}, content};
}

describe('toLogicalPoint', () => {
  // 화면이 절반으로 축소되어 있어도 저장되는 좌표는 언제나 960×540 기준이다.
  it('maps a screen point onto the logical canvas', () => {
    expect(toLogicalPoint({clientX: 100, clientY: 50}, RECT)).toEqual({x: 0, y: 0});
    expect(toLogicalPoint({clientX: 580, clientY: 320}, RECT)).toEqual({
      x: SLIDE_WIDTH,
      y: SLIDE_HEIGHT,
    });
    expect(toLogicalPoint({clientX: 340, clientY: 185}, RECT)).toEqual({
      x: 480,
      y: 270,
    });
  });

  // 확대는 사각형을 키우는 것으로 이미 표현된다 — 별도의 변환 행렬이 없다.
  it('stays correct when the canvas is zoomed', () => {
    const zoomed = {left: 0, top: 0, width: 1920, height: 1080};
    expect(toLogicalPoint({clientX: 960, clientY: 540}, zoomed)).toEqual({
      x: 480,
      y: 270,
    });
  });

  it('keeps stylus pressure but drops the mouse constant', () => {
    expect(toLogicalPoint({clientX: 340, clientY: 185, pressure: 0.5}, RECT).p).toBe(
      undefined
    );
    expect(toLogicalPoint({clientX: 340, clientY: 185, pressure: 0}, RECT).p).toBe(
      undefined
    );
    expect(toLogicalPoint({clientX: 340, clientY: 185, pressure: 0.83}, RECT).p).toBe(
      0.83
    );
  });

  it('survives a zero-sized rect instead of dividing by zero', () => {
    expect(toLogicalPoint({clientX: 10, clientY: 10}, {...RECT, width: 0})).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe('strokePath', () => {
  it('renders a single point as a zero-length segment', () => {
    // round linecap 이 이것을 점으로 그린다. 빈 문자열이면 점 찍기가 사라진다.
    expect(strokePath([{x: 5, y: 6}])).toBe('M 5 6 L 5 6');
  });

  it('renders two points as a straight line', () => {
    expect(
      strokePath([
        {x: 0, y: 0},
        {x: 10, y: 10},
      ])
    ).toBe('M 0 0 L 10 10');
  });

  it('smooths three or more points with midpoint quadratics', () => {
    const path = strokePath([
      {x: 0, y: 0},
      {x: 10, y: 0},
      {x: 20, y: 10},
    ]);
    expect(path).toBe('M 0 0 Q 10 0 15 5 L 20 10');
  });

  it('returns an empty path for no points', () => {
    expect(strokePath([])).toBe('');
  });
});

describe('pointSegmentDistance', () => {
  it('measures to the projection inside the segment', () => {
    expect(pointSegmentDistance({x: 5, y: 3}, {x: 0, y: 0}, {x: 10, y: 0})).toBe(3);
  });

  it('measures to the endpoint outside the segment', () => {
    expect(pointSegmentDistance({x: -4, y: 3}, {x: 0, y: 0}, {x: 10, y: 0})).toBe(5);
  });

  it('handles a degenerate segment', () => {
    expect(pointSegmentDistance({x: 3, y: 4}, {x: 0, y: 0}, {x: 0, y: 0})).toBe(5);
  });
});

describe('simplifyPoints', () => {
  it('collapses a straight run to its endpoints', () => {
    const dense = Array.from({length: 20}, (_, i) => ({x: i * 5, y: 0}));
    expect(simplifyPoints(dense)).toEqual([
      {x: 0, y: 0},
      {x: 95, y: 0},
    ]);
  });

  it('keeps the corner of a bent stroke', () => {
    const simplified = simplifyPoints([
      {x: 0, y: 0},
      {x: 50, y: 0},
      {x: 100, y: 0},
      {x: 100, y: 50},
      {x: 100, y: 100},
    ]);
    expect(simplified).toEqual([
      {x: 0, y: 0},
      {x: 100, y: 0},
      {x: 100, y: 100},
    ]);
  });

  it('always keeps the first and last point', () => {
    const jitter = [
      {x: 0, y: 0},
      {x: 0.2, y: 0.1},
      {x: 0.1, y: 0.2},
      {x: 0.3, y: 0.1},
    ];
    const simplified = simplifyPoints(jitter);
    expect(simplified[0]).toEqual({x: 0, y: 0});
    expect(simplified[simplified.length - 1]).toEqual({x: 0.3, y: 0.1});
  });

  it('leaves one- and two-point strokes alone', () => {
    expect(simplifyPoints([{x: 1, y: 1}])).toEqual([{x: 1, y: 1}]);
  });
});

describe('hitTestStroke', () => {
  const line = stroke([
    {x: 0, y: 0},
    {x: 100, y: 0},
  ]);

  it('hits within the radius plus half the stroke width', () => {
    // 반경 5 + 굵기 4 의 절반 = 7
    expect(hitTestStroke(line, {x: 50, y: 6}, 5)).toBe(true);
    expect(hitTestStroke(line, {x: 50, y: 8}, 5)).toBe(false);
  });

  it('widens the hit area for a thicker stroke', () => {
    const fat = stroke(
      [
        {x: 0, y: 0},
        {x: 100, y: 0},
      ],
      {width: 32}
    );
    expect(hitTestStroke(fat, {x: 50, y: 20}, 5)).toBe(true);
  });

  it('hits a single-point dot', () => {
    const dot = stroke([{x: 10, y: 10}]);
    expect(hitTestStroke(dot, {x: 13, y: 10}, 5)).toBe(true);
    expect(hitTestStroke(dot, {x: 30, y: 10}, 5)).toBe(false);
  });

  it('misses an empty stroke', () => {
    expect(hitTestStroke(stroke([]), {x: 0, y: 0}, 5)).toBe(false);
  });
});

describe('hashSlide', () => {
  it('is stable and 8 hex digits wide', () => {
    expect(hashSlide('# Slide')).toBe(hashSlide('# Slide'));
    expect(hashSlide('# Slide')).toMatch(/^[0-9a-f]{8}$/);
  });

  it('separates different content', () => {
    expect(hashSlide('# A')).not.toBe(hashSlide('# B'));
  });

  it('hashes the empty string without crashing', () => {
    expect(hashSlide('')).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('serializeDeckInk / isInkEmpty', () => {
  it('drops empty slides and sorts by index', () => {
    const deck: DeckInk = {
      2: {hash: 'bbbbbbbb', strokes: [stroke([{x: 1, y: 1}])]},
      0: {hash: 'aaaaaaaa', strokes: [stroke([{x: 2, y: 2}])]},
      1: {hash: 'cccccccc', strokes: []},
    };
    expect(serializeDeckInk(deck)).toEqual({
      version: 1,
      slides: [
        {index: 0, hash: 'aaaaaaaa', strokes: [stroke([{x: 2, y: 2}])]},
        {index: 2, hash: 'bbbbbbbb', strokes: [stroke([{x: 1, y: 1}])]},
      ],
    });
  });

  it('reports an all-erased deck as empty', () => {
    expect(isInkEmpty({0: {hash: 'aaaaaaaa', strokes: []}})).toBe(true);
    expect(isInkEmpty({})).toBe(true);
    expect(isInkEmpty({0: {hash: 'aaaaaaaa', strokes: [stroke([])]}})).toBe(false);
  });
});

describe('restoreDeckInk', () => {
  const slides = [slide('# A'), slide('# B'), slide('# C')];

  function doc(entries: Array<{index: number; hash: string}>): WikiPageInkDocument {
    return {
      version: 1,
      slides: entries.map(entry => ({...entry, strokes: [stroke([{x: 1, y: 1}])]})),
    };
  }

  it('follows the content hash when slides are reordered', () => {
    // 저장 당시 index 2 였던 "# C" 가 맨 앞으로 옮겨져도 잉크가 따라간다.
    const saved = doc([{index: 2, hash: hashSlide('# C')}]);
    const restored = restoreDeckInk(saved, [slide('# C'), slide('# A')]);
    expect(Object.keys(restored)).toEqual(['0']);
  });

  it('falls back to the index when the content changed', () => {
    const saved = doc([{index: 1, hash: 'deadbeef'}]);
    const restored = restoreDeckInk(saved, slides);
    expect(Object.keys(restored)).toEqual(['1']);
    expect(restored[1].hash).toBe(hashSlide('# B'));
  });

  it('drops ink that matches neither hash nor index', () => {
    const saved = doc([{index: 9, hash: 'deadbeef'}]);
    expect(restoreDeckInk(saved, slides)).toEqual({});
  });

  // 해시 짝짓기를 먼저 다 끝내지 않으면, index 로 자리를 차지한 잉크가
  // 정확한 해시 짝을 밀어낸다.
  it('resolves every hash match before any index fallback', () => {
    const saved: WikiPageInkDocument = {
      version: 1,
      slides: [
        {
          index: 0,
          hash: 'deadbeef',
          strokes: [stroke([{x: 1, y: 1}], {id: 'fallback'})],
        },
        {
          index: 2,
          hash: hashSlide('# A'),
          strokes: [stroke([{x: 2, y: 2}], {id: 'exact'})],
        },
      ],
    };
    const restored = restoreDeckInk(saved, slides);
    expect(restored[0].strokes[0].id).toBe('exact');
    // index 0 은 정확한 짝이 가져갔으므로 폴백 잉크는 갈 곳이 없다.
    expect(restored[1]).toBeUndefined();
  });

  it('ignores a missing or malformed document', () => {
    expect(restoreDeckInk(null, slides)).toEqual({});
    expect(restoreDeckInk(undefined, slides)).toEqual({});
    expect(restoreDeckInk({version: 1, slides: []}, slides)).toEqual({});
  });

  it('skips entries that carry no strokes', () => {
    const saved: WikiPageInkDocument = {
      version: 1,
      slides: [{index: 0, hash: hashSlide('# A'), strokes: []}],
    };
    expect(restoreDeckInk(saved, slides)).toEqual({});
  });
});

describe('inkByteSize', () => {
  it('measures the serialized document in bytes', () => {
    const empty: WikiPageInkDocument = {version: 1, slides: []};
    expect(inkByteSize(empty)).toBe(JSON.stringify(empty).length);
  });

  it('counts multi-byte characters as their encoded length', () => {
    const doc: WikiPageInkDocument = {
      version: 1,
      slides: [{index: 0, hash: 'aaaaaaaa', strokes: [stroke([], {id: '가나다'})]}],
    };
    expect(inkByteSize(doc)).toBeGreaterThan(JSON.stringify(doc).length);
  });
});
