import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {toast} from 'sonner';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';

import SlideDeck from '@/components/slides/SlideDeck';
import {GOTO_BUFFER_MS, SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import {hashSlide} from '@/lib/slide-ink';

vi.mock('sonner', () => ({toast: {error: vi.fn(), success: vi.fn()}}));

// 발표자 보기의 벽시계는 사용자 설정(→ AuthProvider)을 거쳐 들어간다. 덱
// 테스트에는 세션이 없으므로 포맷터만 목으로 교체한다.
vi.mock('@/hooks/useFormatDateTime', () => ({
  useFormatDateTime: () => ({formatTime: () => '14:05'}),
}));

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({
    // 보간 값을 '/' 로 이어 붙인다 — 카운터는 "1/3", 번호 배지는 "3" 이 된다.
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key} ${Object.values(opts).join('/')}` : key,
  }),
}));

const DECK = '# A\n\n첫 슬라이드\n\n---\n\n# B\n\n둘째 슬라이드\n\n---\n\n# C';

// 인쇄용 영역이 전체 슬라이드를 항상 렌더하므로, 현재 슬라이드 검증은
// 화면 영역(<main>)으로 한정한다.
const stage = () => within(screen.getByRole('main'));

// jsdom 은 포인터 캡처도 레이아웃도 구현하지 않는다. 잉크 좌표가 논리 좌표와
// 1:1 이 되도록 캔버스 사각형을 고정한다.
beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.getBoundingClientRect = vi.fn(
    () =>
      ({
        left: 0,
        top: 0,
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        right: SLIDE_WIDTH,
        bottom: SLIDE_HEIGHT,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
  );
});

/** 화면(main)의 잉크 레이어 — 인쇄 포털에도 같은 레이어가 있으므로 좁혀 잡는다. */
const inkLayer = () => stage().getAllByTestId('slide-ink-layer')[0];

function drawLine(from: [number, number], to: [number, number]) {
  const node = inkLayer();
  fireEvent.pointerDown(node, {pointerId: 1, clientX: from[0], clientY: from[1]});
  fireEvent.pointerMove(node, {pointerId: 1, clientX: to[0], clientY: to[1]});
  fireEvent.pointerUp(node, {pointerId: 1, clientX: to[0], clientY: to[1]});
}

/** 현재 화면 슬라이드에 그려진 획의 수 (진행 중인 빈 path 는 뺀다). */
function strokeCount(): number {
  return inkLayer().querySelectorAll('path[d]:not([d=""])').length;
}

describe('SlideDeck', () => {
  it('shows the first slide and the slide counter', () => {
    render(<SlideDeck markdown={DECK} />);
    expect(stage().getByRole('heading', {name: 'A'})).toBeInTheDocument();
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });

  it('advances to the next slide with the arrow key', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(stage().getByRole('heading', {name: 'B'})).toBeInTheDocument();
    expect(screen.getByText('wikiSlides.counter 2/3')).toBeInTheDocument();
  });

  it('jumps to the last slide with End and clamps at the boundary', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'End'});
    expect(stage().getByRole('heading', {name: 'C'})).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(screen.getByText('wikiSlides.counter 3/3')).toBeInTheDocument();
  });

  // 도구 줄은 스테이지 안에 있다. 그 단추의 클릭이 스테이지의 "다음 장" 으로 번지면 "이전" 이 제자리가 된다.
  it('keeps control strip clicks from also advancing the slide', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    const prev = stage().getAllByRole('button', {name: 'wikiSlides.prev'});
    fireEvent.click(prev[prev.length - 1]);
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();

    fireEvent.click(stage().getAllByRole('button', {name: 'wikiSlides.next'}).at(-1)!);
    expect(screen.getByText('wikiSlides.counter 2/3')).toBeInTheDocument();
  });

  it('calls onClose when Escape is pressed outside fullscreen', () => {
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onClose={onClose} />);
    fireEvent.keyDown(window, {key: 'Escape'});
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('renders an empty hint when there are no slides', () => {
    render(<SlideDeck markdown={'   '} />);
    expect(screen.getByText('wikiSlides.empty')).toBeInTheDocument();
  });

  it('renders one print page per slide in a body-level portal', () => {
    render(<SlideDeck markdown={DECK} />);
    const portal = document.body.querySelector('.slidedeck-print-portal');
    expect(portal).not.toBeNull();
    // 슬라이드 3장 → 인쇄 페이지 3장 (여분의 빈 페이지 없음)
    expect(portal?.querySelectorAll('.slidedeck-print-page')).toHaveLength(3);
  });

  it('renders a single print page for a single-slide deck', () => {
    render(<SlideDeck markdown={'# 유일한 슬라이드'} />);
    const portal = document.body.querySelector('.slidedeck-print-portal');
    expect(portal?.querySelectorAll('.slidedeck-print-page')).toHaveLength(1);
  });

  it('toggles the overview with the O key and closes it with Escape', () => {
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onClose={onClose} />);
    expect(screen.queryByText('wikiSlides.overview')).not.toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'o'});
    expect(screen.getByText('wikiSlides.overview')).toBeInTheDocument();

    // 오버뷰가 열려 있으면 Escape 는 발표를 종료하지 않고 오버뷰만 닫는다
    fireEvent.keyDown(window, {key: 'Escape'});
    expect(screen.queryByText('wikiSlides.overview')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('SlideDeck slideshow tools', () => {
  it('starts with no tool in hand so a click still advances', () => {
    render(<SlideDeck markdown={DECK} />);
    expect(inkLayer().dataset.active).toBe('off');
    fireEvent.click(screen.getByRole('main'));
    expect(screen.getByText('wikiSlides.counter 2/3')).toBeInTheDocument();
  });

  it.each([
    ['p', 'pen'],
    ['h', 'highlighter'],
    ['e', 'eraser'],
  ])('arms the ink layer with the %s key', key => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key});
    expect(inkLayer().dataset.active).toBe('on');
  });

  // 그리려고 누른 것이 곧 다음 장이 되면 잉크를 남길 수가 없다.
  it('stops a stage click from advancing while a tool is held', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    fireEvent.click(screen.getByRole('main'));
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });

  // 레이저는 그리지 않지만 클릭으로 넘어가지도 않는다 (PowerPoint 와 같다).
  it('holds the slide with the laser pointer without arming the ink layer', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'l'});
    expect(inkLayer().dataset.active).toBe('off');
    fireEvent.click(screen.getByRole('main'));
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });

  it('keeps a drawn stroke on its own slide', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    expect(strokeCount()).toBe(1);

    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(strokeCount()).toBe(0);

    fireEvent.keyDown(window, {key: 'ArrowLeft'});
    expect(strokeCount()).toBe(1);
  });

  it('erases a stroke the eraser passes over', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    expect(strokeCount()).toBe(1);

    fireEvent.keyDown(window, {key: 'e'});
    drawLine([150, 100], [250, 100]);
    expect(strokeCount()).toBe(0);
  });

  it('wipes only the current slide with Shift+E', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    drawLine([100, 200], [300, 200]);

    fireEvent.keyDown(window, {key: 'E', shiftKey: true});
    expect(strokeCount()).toBe(0);

    fireEvent.keyDown(window, {key: 'ArrowLeft'});
    expect(strokeCount()).toBe(1);
  });

  it('undoes and redoes the last stroke', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    drawLine([100, 200], [300, 200]);
    expect(strokeCount()).toBe(2);

    fireEvent.keyDown(window, {key: 'z', ctrlKey: true});
    expect(strokeCount()).toBe(1);

    fireEvent.keyDown(window, {key: 'z', ctrlKey: true, shiftKey: true});
    expect(strokeCount()).toBe(2);

    fireEvent.keyDown(window, {key: 'y', ctrlKey: true});
    expect(strokeCount()).toBe(2);
  });

  it('hides and shows ink with Ctrl+M', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);

    fireEvent.keyDown(window, {key: 'm', ctrlKey: true});
    expect(stage().queryAllByTestId('slide-ink-layer')).toHaveLength(0);

    fireEvent.keyDown(window, {key: 'm', ctrlKey: true});
    expect(strokeCount()).toBe(1);
  });

  // 숨겨 둔 채로 그리면 그린 것이 어디로 갔는지 알 수 없다.
  it('brings ink back into view when a pen is picked up', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'm', ctrlKey: true});
    expect(stage().queryAllByTestId('slide-ink-layer')).toHaveLength(0);

    fireEvent.keyDown(window, {key: 'p'});
    expect(inkLayer().dataset.active).toBe('on');
  });

  it('selects a tool with the PowerPoint Ctrl alias', () => {
    render(<SlideDeck markdown={DECK} />);
    // Ctrl+I 는 형광펜이다 — 단일 키(H)와 글자가 다르다.
    fireEvent.keyDown(window, {key: 'i', ctrlKey: true});
    expect(inkLayer().dataset.active).toBe('on');
  });

  // Esc 는 한 번에 한 단계만 내려간다.
  it('drops the tool on the first Escape and exits on the second', () => {
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onClose={onClose} />);
    fireEvent.keyDown(window, {key: 'p'});

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(inkLayer().dataset.active).toBe('off');
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores shortcuts while a text field has focus', () => {
    render(<SlideDeck markdown={DECK} />);
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, {key: 'p'});
    expect(inkLayer().dataset.active).toBe('off');
    input.remove();
  });

  it('opens the overview with the G alias', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'g'});
    expect(screen.getByText('wikiSlides.overview')).toBeInTheDocument();
  });

  it('prints the current session ink onto every print page', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);

    const portal = document.body.querySelector('.slidedeck-print-portal');
    const printed = portal?.querySelectorAll('path[d]:not([d=""])');
    expect(printed?.length).toBe(1);
  });
});

describe('SlideDeck screen aids', () => {
  const canvas = () => stage().getByTestId('slide-canvas');

  it('blanks the screen to black and back with B', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'b'});
    expect(screen.getByTestId('slide-blank')).toHaveClass('bg-black');

    fireEvent.keyDown(window, {key: 'b'});
    expect(screen.queryByTestId('slide-blank')).not.toBeInTheDocument();
  });

  it('blanks to white with W and swaps between the two', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'w'});
    expect(screen.getByTestId('slide-blank')).toHaveClass('bg-white');

    fireEvent.keyDown(window, {key: 'b'});
    expect(screen.getByTestId('slide-blank')).toHaveClass('bg-black');
  });

  // PowerPoint 는 가린 화면에서 아무 키나 누르면 되돌아온다.
  it('lifts the blank on any other key', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'b'});
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(screen.queryByTestId('slide-blank')).not.toBeInTheDocument();
    // 가림을 푸는 키였을 뿐이므로 슬라이드는 넘어가지 않는다.
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });

  it('lifts the blank when the screen is clicked', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'w'});
    fireEvent.click(screen.getByTestId('slide-blank'));
    expect(screen.queryByTestId('slide-blank')).not.toBeInTheDocument();
  });

  it('steps the zoom level with + and - and resets with 0', () => {
    render(<SlideDeck markdown={DECK} />);
    expect(canvas().style.transform).toContain('scale(1)');

    fireEvent.keyDown(window, {key: '+'});
    expect(canvas().style.transform).toContain('scale(1.5)');

    fireEvent.keyDown(window, {key: '+'});
    expect(canvas().style.transform).toContain('scale(2)');

    fireEvent.keyDown(window, {key: '-'});
    expect(canvas().style.transform).toContain('scale(1.5)');

    fireEvent.keyDown(window, {key: '0'});
    expect(canvas().style.transform).toContain('scale(1)');
  });

  it('accepts the unshifted = key as zoom in', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '='});
    expect(canvas().style.transform).toContain('scale(1.5)');
  });

  it('stops zooming out at 1x and in at the last step', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '-'});
    expect(canvas().style.transform).toContain('scale(1)');

    for (let i = 0; i < 8; i += 1) {
      fireEvent.keyDown(window, {key: '+'});
    }
    expect(canvas().style.transform).toContain('scale(4)');
  });

  it('picks a zoom area with the magnifier', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'z'});
    const picker = stage().getByTestId('slide-zoom-picker');

    fireEvent.pointerDown(picker, {clientX: 700, clientY: 300});
    // 고르고 나면 돋보기는 물러나고 그 자리가 2배로 확대된다.
    expect(stage().queryByTestId('slide-zoom-picker')).not.toBeInTheDocument();
    expect(canvas().style.transform).toContain('scale(2)');
  });

  it('shows the laser only while the laser tool is held', () => {
    render(<SlideDeck markdown={DECK} />);
    expect(stage().queryByTestId('slide-laser')).not.toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'l'});
    expect(stage().getByTestId('slide-laser')).toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'a'});
    expect(stage().queryByTestId('slide-laser')).not.toBeInTheDocument();
  });

  it('keeps ink coordinates correct while the slide is zoomed', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    fireEvent.keyDown(window, {key: '+'});
    drawLine([100, 100], [300, 100]);
    // 좌표 역산이 실측 사각형 기준이라 확대 중에도 획이 그대로 커밋된다.
    expect(strokeCount()).toBe(1);
  });

  // Esc 는 한 번에 한 단계씩만 내려간다.
  it('unwinds zoom, blank, tool, overview, then exits with Escape', () => {
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onClose={onClose} />);
    fireEvent.keyDown(window, {key: 'p'});
    fireEvent.keyDown(window, {key: 'o'});
    fireEvent.keyDown(window, {key: '+'});
    fireEvent.keyDown(window, {key: 'b'});

    // 화면을 덮고 있는 것부터 물러난다 — 가림이 먼저다.
    fireEvent.keyDown(window, {key: 'Escape'});
    expect(screen.queryByTestId('slide-blank')).not.toBeInTheDocument();
    expect(canvas().style.transform).toContain('scale(1.5)');

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(canvas().style.transform).toContain('scale(1)');
    expect(inkLayer().dataset.active).toBe('on');

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(inkLayer().dataset.active).toBe('off');
    expect(screen.getByText('wikiSlides.overview')).toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(screen.queryByText('wikiSlides.overview')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('hides and shows ink with Ctrl+M even while blanked out', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    fireEvent.keyDown(window, {key: 'b'});
    // 가림 중에는 Ctrl 조합도 먼저 가림을 푼다 — 보이지 않는 화면의 잉크를
    // 토글해 봐야 사용자는 아무 변화도 느끼지 못한다.
    fireEvent.keyDown(window, {key: 'm', ctrlKey: true});
    expect(screen.queryByTestId('slide-blank')).not.toBeInTheDocument();
    expect(strokeCount()).toBe(1);
  });

  it('does not advance on a stage click while zoomed', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '+'});
    fireEvent.click(screen.getByRole('main'));
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });
});

describe('SlideDeck navigation aids', () => {
  const badge = () => screen.queryByTestId('slide-goto-badge');

  it('jumps to a slide typed as a number', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '3'});
    expect(badge()).toHaveTextContent('3');

    fireEvent.keyDown(window, {key: 'Enter'});
    expect(screen.getByText('wikiSlides.counter 3/3')).toBeInTheDocument();
    expect(badge()).not.toBeInTheDocument();
  });

  it('collects multiple digits before jumping', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '1'});
    fireEvent.keyDown(window, {key: '2'});
    expect(badge()).toHaveTextContent('12');

    // 덱보다 큰 번호는 마지막 슬라이드로 잘린다.
    fireEvent.keyDown(window, {key: 'Enter'});
    expect(screen.getByText('wikiSlides.counter 3/3')).toBeInTheDocument();
  });

  // 버퍼가 비어 있을 때의 0 은 배율 되돌리기다 — 0번 슬라이드는 없다.
  it('treats a leading zero as zoom reset, not a digit', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '+'});
    fireEvent.keyDown(window, {key: '0'});
    expect(badge()).not.toBeInTheDocument();
    expect(stage().getByTestId('slide-canvas').style.transform).toContain('scale(1)');

    // 버퍼가 차 있으면 같은 0 이 자릿수로 들어간다.
    fireEvent.keyDown(window, {key: '1'});
    fireEvent.keyDown(window, {key: '0'});
    expect(badge()).toHaveTextContent('10');
  });

  it('erases digits with Backspace and drops the buffer on Escape', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '2'});
    fireEvent.keyDown(window, {key: '3'});
    fireEvent.keyDown(window, {key: 'Backspace'});
    expect(badge()).toHaveTextContent('2');

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(badge()).not.toBeInTheDocument();
  });

  it('forgets a stale buffer after the timeout', () => {
    vi.useFakeTimers();
    try {
      render(<SlideDeck markdown={DECK} />);
      fireEvent.keyDown(window, {key: '2'});
      expect(badge()).toHaveTextContent('2');
      act(() => {
        vi.advanceTimersByTime(GOTO_BUFFER_MS + 10);
      });
      expect(badge()).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('goes back to the slide it came from with Backspace', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'End'});
    expect(screen.getByText('wikiSlides.counter 3/3')).toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'Backspace'});
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });

  it('opens the shortcut table with ? and F1', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '?'});
    expect(screen.getByText('wikiSlides.shortcuts.title')).toBeInTheDocument();

    fireEvent.keyDown(window, {key: '?'});
    expect(screen.queryByText('wikiSlides.shortcuts.title')).not.toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'F1'});
    expect(screen.getByText('wikiSlides.shortcuts.title')).toBeInTheDocument();
  });

  // 표를 읽는 동안 뒤의 슬라이드가 넘어가면 읽던 자리를 잃는다.
  it('freezes the deck while the shortcut table is open', () => {
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: '?'});
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });
});

describe('SlideDeck presenter view', () => {
  /** window.open 이 돌려줄 가짜 창 — 포털이 붙을 실제 문서를 들고 있다. */
  function stubPopup() {
    const doc = document.implementation.createHTMLDocument('presenter');
    const popup = {
      document: doc,
      close: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal(
      'open',
      vi.fn(() => popup)
    );
    return popup;
  }

  afterEach(() => vi.unstubAllGlobals());

  /** 팝업 문서 안에서 글자로 요소를 찾는다. */
  function inPopup(popup: {document: Document}, text: string) {
    return Array.from(popup.document.body.querySelectorAll('*')).find(
      node => node.textContent?.trim() === text
    );
  }

  it('opens the presenter window with N', () => {
    const popup = stubPopup();
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'n'});

    expect(inPopup(popup, 'wikiSlides.presenter.notes')).toBeDefined();
    expect(popup.document.title).toBe('wikiSlides.presenter.title');
  });

  // 아래 도구 줄의 버튼도 같은 창을 열고 닫는다(원본은 이 버튼에 처리기를 넘기지 않아 눌러도 아무 일이 없었다).
  it('toggles the presenter window from the control strip button', () => {
    const popup = stubPopup();
    render(<SlideDeck markdown={DECK} />);
    const strip = screen.getAllByRole('button', {name: 'wikiSlides.presenter.open'});
    fireEvent.click(strip[strip.length - 1]);

    expect(window.open).toHaveBeenCalledOnce();
    expect(inPopup(popup, 'wikiSlides.presenter.notes')).toBeDefined();
    const pressed = screen
      .getAllByRole('button', {name: 'wikiSlides.presenter.open'})
      .at(-1)!;
    expect(pressed).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(pressed);
    expect(popup.close).toHaveBeenCalledOnce();
  });

  it('closes the presenter window with N again', () => {
    const popup = stubPopup();
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'n'});
    fireEvent.keyDown(window, {key: 'n'});
    expect(popup.close).toHaveBeenCalledOnce();
  });

  // 발표자 보기는 같은 트리에 있으므로 index 를 맞출 프로토콜이 없다.
  it('mirrors the current slide into the presenter window', () => {
    const popup = stubPopup();
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'n'});
    expect(inPopup(popup, 'wikiSlides.counter 1/3')).toBeDefined();

    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(inPopup(popup, 'wikiSlides.counter 2/3')).toBeDefined();
  });

  it('advances the main deck from the presenter window', () => {
    const popup = stubPopup();
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'n'});

    const next = Array.from(popup.document.querySelectorAll('button')).find(button =>
      button.textContent?.includes('wikiSlides.next')
    );
    expect(next).toBeDefined();
    // `createHTMLDocument` 로 만든 가짜 창에는 defaultView 가 없어
    // fireEvent 가 이벤트를 만들지 못한다. React 는 포털 컨테이너에도
    // 리스너를 붙이므로 직접 올려 보내면 그대로 닿는다.
    act(() => {
      next!.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    });
    expect(screen.getByText('wikiSlides.counter 2/3')).toBeInTheDocument();
  });

  it('takes the presenter window down when the presentation ends', () => {
    const popup = stubPopup();
    const {unmount} = render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'n'});
    unmount();
    expect(popup.close).toHaveBeenCalled();
  });

  // 팝업이 막히면 화면에 아무 변화가 없다 — 말해 주지 않으면 고장으로 보인다.
  it('warns when the browser blocks the popup', () => {
    vi.stubGlobal(
      'open',
      vi.fn(() => null)
    );
    render(<SlideDeck markdown={DECK} />);
    fireEvent.keyDown(window, {key: 'n'});
    expect(toast.error).toHaveBeenCalledWith('wikiSlides.presenter.popupBlocked');
  });
});

describe('SlideDeck keeping ink', () => {
  /** 마지막까지 붙들고 있는 저장 약속 — 진행 중 상태를 검사할 수 있다. */
  function deferred() {
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return {promise, resolve, reject};
  }

  function drawSomething() {
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    fireEvent.keyDown(window, {key: 'Escape'});
  }

  it('asks before leaving with fresh ink', async () => {
    const onSaveInk = vi.fn().mockResolvedValue(undefined);
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={vi.fn()} />);

    drawSomething();
    // 첫 Escape 는 도구만 내려놓는다.
    expect(screen.queryByText('wikiSlides.ink.keepTitle')).not.toBeInTheDocument();

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(await screen.findByText('wikiSlides.ink.keepTitle')).toBeVisible();
  });

  it('leaves straight away when nothing was drawn', () => {
    const onClose = vi.fn();
    const onSaveInk = vi.fn();
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={onClose} />);

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSaveInk).not.toHaveBeenCalled();
  });

  // 저장할 수 없는데 묻는 것은 거짓 선택지다.
  it('never asks when the screen cannot save', () => {
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onClose={onClose} />);

    drawSomething();
    fireEvent.keyDown(window, {key: 'Escape'});
    expect(screen.queryByText('wikiSlides.ink.keepTitle')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('saves the deck ink when the presenter keeps it', async () => {
    const onSaveInk = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={onClose} />);

    drawSomething();
    fireEvent.keyDown(window, {key: 'Escape'});
    fireEvent.click(await screen.findByRole('button', {name: /wikiSlides.ink.keep$/}));

    // 저장이 끝나야 대화상자가 닫힌다 — 그 갱신까지 기다린다.
    await waitFor(() =>
      expect(screen.queryByText('wikiSlides.ink.keepTitle')).not.toBeInTheDocument()
    );
    expect(onSaveInk).toHaveBeenCalledOnce();
    const document = onSaveInk.mock.calls[0][0];
    expect(document.version).toBe(1);
    expect(document.slides).toHaveLength(1);
    expect(document.slides[0]).toMatchObject({index: 0});
    expect(document.slides[0].strokes).toHaveLength(1);
    expect(onClose).toHaveBeenCalledOnce();
  });

  // 모두 지우고 유지하면 저장이 아니라 삭제다.
  it('sends null when every stroke was erased', async () => {
    const onSaveInk = vi.fn().mockResolvedValue(undefined);
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={vi.fn()} />);

    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);
    fireEvent.keyDown(window, {key: 'E', shiftKey: true});
    fireEvent.keyDown(window, {key: 'Escape'});
    fireEvent.keyDown(window, {key: 'Escape'});

    fireEvent.click(await screen.findByRole('button', {name: /wikiSlides.ink.keep$/}));
    await waitFor(() =>
      expect(screen.queryByText('wikiSlides.ink.keepTitle')).not.toBeInTheDocument()
    );
    expect(onSaveInk).toHaveBeenCalledWith(null);
  });

  it('discards the ink without saving', async () => {
    const onSaveInk = vi.fn();
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={onClose} />);

    drawSomething();
    fireEvent.keyDown(window, {key: 'Escape'});
    fireEvent.click(
      await screen.findByRole('button', {name: 'wikiSlides.ink.discard'})
    );

    expect(onSaveInk).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('returns to the presentation on cancel', async () => {
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onSaveInk={vi.fn()} onClose={onClose} />);

    drawSomething();
    fireEvent.keyDown(window, {key: 'Escape'});
    fireEvent.click(await screen.findByRole('button', {name: 'common.cancel'}));

    expect(onClose).not.toHaveBeenCalled();
    expect(strokeCount()).toBe(1);
  });

  // 저장이 실패했는데 조용히 닫으면 필기가 사라진 줄도 모른다.
  it('keeps the deck open when the save fails', async () => {
    const onSaveInk = vi.fn().mockRejectedValue(new Error('서버가 거절했다'));
    const onClose = vi.fn();
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={onClose} />);

    drawSomething();
    fireEvent.keyDown(window, {key: 'Escape'});
    fireEvent.click(await screen.findByRole('button', {name: /wikiSlides.ink.keep$/}));

    expect(await screen.findByText('서버가 거절했다')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('locks the buttons while the save is in flight', async () => {
    const gate = deferred();
    const onSaveInk = vi.fn().mockReturnValue(gate.promise);
    render(<SlideDeck markdown={DECK} onSaveInk={onSaveInk} onClose={vi.fn()} />);

    drawSomething();
    fireEvent.keyDown(window, {key: 'Escape'});
    fireEvent.click(await screen.findByRole('button', {name: /wikiSlides.ink.keep$/}));

    await vi.waitFor(() =>
      expect(
        screen.getByRole('button', {name: 'wikiSlides.ink.discard'})
      ).toBeDisabled()
    );
    await act(async () => {
      gate.resolve();
    });
  });

  it('restores ink saved from an earlier presentation', () => {
    render(
      <SlideDeck
        markdown={DECK}
        initialInk={{
          version: 1,
          slides: [
            {
              index: 1,
              hash: hashSlide('# B\n\n둘째 슬라이드'),
              strokes: [
                {
                  id: 'a',
                  tool: 'pen',
                  color: '#ef4444',
                  width: 4,
                  points: [
                    {x: 10, y: 10},
                    {x: 90, y: 10},
                  ],
                },
              ],
            },
          ],
        }}
      />
    );

    expect(strokeCount()).toBe(0);
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(strokeCount()).toBe(1);
  });

  // 불러오기만 하고 아무것도 하지 않았으면 물을 이유가 없다.
  it('does not ask when the restored ink was left untouched', () => {
    const onClose = vi.fn();
    render(
      <SlideDeck
        markdown={DECK}
        onClose={onClose}
        onSaveInk={vi.fn()}
        initialInk={{
          version: 1,
          slides: [
            {
              index: 0,
              hash: hashSlide('# A\n\n첫 슬라이드'),
              strokes: [
                {
                  id: 'a',
                  tool: 'pen',
                  color: '#ef4444',
                  width: 4,
                  points: [{x: 1, y: 1}],
                },
              ],
            },
          ],
        }}
      />
    );

    fireEvent.keyDown(window, {key: 'Escape'});
    expect(onClose).toHaveBeenCalledOnce();
  });
});

// 컨텍스트 메뉴 항목이 대화상자를 열면 메뉴가 닫히기 전에 대화상자가 먼저 열린다. Radix 는 열린 층을 한 목록으로
// 세어 마지막 층이 닫힐 때 body 의 pointer-events 를 되돌린다. 메뉴와 대화상자가 그 목록을 따로 가지면
// (dismissable-layer 가 두 벌 설치되면) 대화상자가 닫히며 `none` 을 남기고, 페이지 전체가 눌리지 않는다
// (src/dependencies.test.ts).
describe('SlideDeck dialogs opened from the context menu', () => {
  // 앞 시험이 남긴 값이 다음 시험의 "원래 값" 이 되지 않게 한다.
  beforeEach(() => {
    document.body.style.pointerEvents = '';
  });

  async function chooseFromContextMenu(name: RegExp) {
    fireEvent.contextMenu(screen.getByRole('main'));
    fireEvent.click(await screen.findByRole('menuitem', {name}));
  }

  it('leaves the page clickable after the shortcut table closes', async () => {
    render(<SlideDeck markdown={DECK} />);

    await chooseFromContextMenu(/wikiSlides.shortcuts.help/);
    const table = await screen.findByRole('dialog');
    fireEvent.click(within(table).getByRole('button', {name: 'common.close'}));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body.style.pointerEvents).not.toBe('none');
  });

  it('leaves the page clickable after the keep-ink question is cancelled', async () => {
    render(<SlideDeck markdown={DECK} onSaveInk={vi.fn()} onClose={vi.fn()} />);
    fireEvent.keyDown(window, {key: 'p'});
    drawLine([100, 100], [300, 100]);

    await chooseFromContextMenu(/wikiSlides.exit/);
    const question = await screen.findByRole('alertdialog');
    fireEvent.click(within(question).getByRole('button', {name: 'common.cancel'}));

    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    );
    expect(document.body.style.pointerEvents).not.toBe('none');
  });
});
