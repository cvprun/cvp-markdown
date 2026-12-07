import {describe, expect, it} from 'vitest';

import {
  DEFAULT_INK_COLOR,
  DEFAULT_INK_WIDTH,
  INK_PALETTE,
  INK_WIDTHS,
  MAX_INK_BYTES,
  SLIDESHOW_KEYS,
  SLIDESHOW_SHORTCUTS,
  SLIDESHOW_TOOLS,
  SLIDESHOW_TOOL_MAP,
  isDrawingTool,
  isInkTool,
  toolForCtrlKey,
  toolForKey,
} from '@/constants/slideshow';
import en from '@/i18n/locales/en.json';
import ko from '@/i18n/locales/ko.json';

/**
 * SlideDeck 이 이미 쓰고 있는 탐색 키. 새 단축키가 이 중 하나를 다시 쓰면
 * 디스패처의 앞선 case 가 가로채 버려 조용히 동작하지 않는다.
 */
const RESERVED_NAVIGATION_KEYS = [
  'arrowright',
  'arrowleft',
  'pagedown',
  'pageup',
  ' ',
  'home',
  'end',
  'escape',
  'enter',
  'backspace',
];

/** 수식키 조합(`ctrl+m`)이 아니라 그 자체로 눌리는 한 글자인가. */
function isPlainKey(key: string): boolean {
  return key.length === 1;
}

function lookup(dict: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      dict
    );
}

/** 상수 표가 참조하는 모든 i18n 키. */
function labelKeys(): string[] {
  return [
    ...SLIDESHOW_TOOLS.map(def => def.labelKey),
    ...INK_PALETTE.map(color => color.labelKey),
    ...SLIDESHOW_SHORTCUTS.flatMap(group => [
      group.titleKey,
      ...group.rows.map(row => row.labelKey),
    ]),
  ];
}

describe('slideshow constants', () => {
  it('gives every tool a distinct plain shortcut', () => {
    const keys = SLIDESHOW_TOOLS.map(def => def.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every(isPlainKey)).toBe(true);
  });

  // 도구 선택과 화면 조작이 같은 글자를 노리면 하나는 절대 도달하지 못한다.
  it('never reuses a letter across tools, screen keys, and navigation', () => {
    const plain = [
      ...SLIDESHOW_TOOLS.map(def => def.key),
      ...Object.values(SLIDESHOW_KEYS).filter(isPlainKey),
      ...RESERVED_NAVIGATION_KEYS.filter(isPlainKey),
    ];
    expect(new Set(plain).size).toBe(plain.length);
  });

  // 오버뷰는 기존 O 를 그대로 쓰고 G 는 PowerPoint 호환 별칭이다.
  it('keeps the existing overview key and adds the PowerPoint alias', () => {
    expect(SLIDESHOW_KEYS.overview).toBe('o');
    expect(SLIDESHOW_KEYS.overviewAlias).toBe('g');
  });

  // E 는 지우개가 가져갔으므로 "모두 지우기" 는 Shift 조합이어야 한다.
  it('moves clear-all off the bare E that the eraser claims', () => {
    expect(SLIDESHOW_TOOL_MAP.eraser.key).toBe('e');
    expect(SLIDESHOW_KEYS.clearSlideInk).toBe('shift+e');
  });

  it('resolves tools from a plain key and a Ctrl alias', () => {
    expect(toolForKey('P')).toBe('pen');
    expect(toolForKey('h')).toBe('highlighter');
    expect(toolForKey('q')).toBeUndefined();
    // PowerPoint 의 형광펜은 Ctrl+I 다 — 단일 키(H)와 글자가 다르다.
    expect(toolForCtrlKey('i')).toBe('highlighter');
    expect(toolForCtrlKey('p')).toBe('pen');
  });

  it('classifies which tools draw and which leave ink', () => {
    expect(isInkTool('pen')).toBe(true);
    expect(isInkTool('highlighter')).toBe(true);
    expect(isInkTool('eraser')).toBe(false);
    expect(isDrawingTool('eraser')).toBe(true);
    expect(isDrawingTool('laser')).toBe(false);
    expect(isDrawingTool('arrow')).toBe(false);
  });

  it('defines every tool in the lookup map', () => {
    for (const def of SLIDESHOW_TOOLS) {
      expect(SLIDESHOW_TOOL_MAP[def.tool]).toBe(def);
    }
  });

  it('uses six-digit hex for every palette color', () => {
    for (const color of INK_PALETTE) {
      expect(color.value).toMatch(/^#[0-9a-f]{6}$/);
    }
    const values = INK_PALETTE.map(color => color.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it('defaults to a color and width that the palette actually offers', () => {
    const values = INK_PALETTE.map(color => color.value);
    expect(values).toContain(DEFAULT_INK_COLOR.pen);
    expect(values).toContain(DEFAULT_INK_COLOR.highlighter);
    expect(INK_WIDTHS.pen).toContain(DEFAULT_INK_WIDTH.pen);
    expect(INK_WIDTHS.highlighter).toContain(DEFAULT_INK_WIDTH.highlighter);
  });

  // DB CHECK(octet_length(ink::TEXT) <= 1048576)와 어긋나면 클라이언트가
  // 통과시킨 저장이 서버에서 거절된다.
  it('mirrors the database size cap exactly', () => {
    expect(MAX_INK_BYTES).toBe(1048576);
  });

  it.each(labelKeys())('translates %s in both locales', key => {
    expect(typeof lookup(en, key)).toBe('string');
    expect(typeof lookup(ko, key)).toBe('string');
  });
});
