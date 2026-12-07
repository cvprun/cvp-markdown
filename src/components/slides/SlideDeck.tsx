import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Maximize,
  Minimize,
  Printer,
  X,
} from 'lucide-react';
import {createPortal} from 'react-dom';
import {toast} from 'sonner';

import {Button} from '@/ui/button';
import {type WikiDirectiveRenderer} from '@/components/MarkdownView';
import SlideContextMenu from '@/components/slides/SlideContextMenu';
import SlideControlStrip from '@/components/slides/SlideControlStrip';
import SlideInkKeepDialog from '@/components/slides/SlideInkKeepDialog';
import SlideInkLayer from '@/components/slides/SlideInkLayer';
import SlideLaserPointer from '@/components/slides/SlideLaserPointer';
import SlideOverview from '@/components/slides/SlideOverview';
import SlidePresenterView from '@/components/slides/SlidePresenterView';
import SlideProgress from '@/components/slides/SlideProgress';
import SlideScaler from '@/components/slides/SlideScaler';
import SlideShortcutsHelp from '@/components/slides/SlideShortcutsHelp';
import SlideTransition from '@/components/slides/SlideTransition';
import SlideView from '@/components/slides/SlideView';
import SlideZoomPicker from '@/components/slides/SlideZoomPicker';
import {
  DEFAULT_INK_COLOR,
  DEFAULT_INK_WIDTH,
  GOTO_BUFFER_MS,
  MAGNIFIER_ZOOM,
  MAX_INK_BYTES,
  SLIDESHOW_KEYS,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  ZOOM_STEPS,
  isDrawingTool,
  isInkTool,
  toolForCtrlKey,
  toolForKey,
} from '@/constants/slideshow';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {usePopupWindow} from '@/hooks/usePopupWindow';
import {usePresentationTimer} from '@/hooks/usePresentationTimer';
import {useSlideInk} from '@/hooks/useSlideInk';
import {errorMessage} from '@/lib/errors';
import {parseSlideDeck} from '@/lib/markdown';
import {
  hashSlide,
  inkByteSize,
  isInkEmpty,
  restoreDeckInk,
  serializeDeckInk,
} from '@/lib/slide-ink';
import type {
  InkPoint,
  SlideCursorMode,
  SlideshowTool,
  WikiPageInkDocument,
} from '@/types/slides';

export interface SlideDeckProps {
  /** 발표할 Markdown 원문 (`---` 로 슬라이드 구분, 프론트매터 지원) */
  markdown?: string;
  /** 존재하는 위키 페이지 제목(소문자) — [[링크]] 끊김 표시용 */
  existingTitles?: ReadonlySet<string>;
  /** 이미지 src 변환 */
  resolveImageSrc?: (src: string) => string;
  /** 발표 종료 콜백 */
  onClose?: () => void;
  /**
   * `::grid` 등 블록 디렉티브 렌더러. 슬라이드 본문(화면·오버뷰·인쇄 포털)의
   * 디렉티브를 렌더하려면 위키 상세의 `directiveRenderers` 를 그대로 넘긴다.
   */
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
  /**
   * 지난 발표에서 유지해 둔 잉크. 마운트 때 한 번만 읽는다 — 발표 도중 다른
   * 멤버가 저장해도 진행 중인 필기를 덮어쓰지 않는다.
   */
  initialInk?: WikiPageInkDocument | null;
  /**
   * 종료 시 "유지" 를 고르면 호출된다. 비어 있으면 `null`(= 행 삭제).
   *
   * 넘기지 않으면 저장할 수 없는 화면이라는 뜻이고, 그때는 묻지 않고 버린다 —
   * 저장할 수 없는데 묻는 것은 거짓 선택지다 (viewer·공개 링크 방문자).
   */
  onSaveInk?: (ink: WikiPageInkDocument | null) => Promise<void>;
  /**
   * 발표자 보기의 벽시계 글자. 주지 않으면 브라우저 언어의 시 · 분이다
   * (`Intl.DateTimeFormat(undefined, {hour: '2-digit', minute: '2-digit'})`).
   */
  formatClock?: (date: Date) => string;
}

/**
 * Wiki Markdown 을 슬라이드로 나눠 한 장씩 보여주는 발표 오버레이.
 *
 * - 슬라이드는 960×540 고정 캔버스(SlideScaler)에 렌더되고 SlideTransition 이
 *   전환을, SlideView 가 레이아웃/테마를 담당한다.
 * - 키보드: →/Space/PageDown 다음, ←/PageUp 이전, Home/End 처음·끝, O 오버뷰,
 *   Esc 오버뷰 닫기 또는 발표 종료, F 전체화면
 * - 보조 도구(PowerPoint 슬라이드 쇼): A 화살표 · P 펜 · H 형광펜 · E 지우개 ·
 *   L 레이저, Shift+E 슬라이드 잉크 모두 지우기, Ctrl+Z/Ctrl+Shift+Z 실행 취소·
 *   다시 실행. 잉크는 SlideInkLayer 가 960×540 논리 좌표로 들고 있으므로 배율이
 *   달라져도 같은 자리에 놓인다.
 * - 하단 진행 바(SlideProgress), 좌하단 컨트롤 막대(SlideControlStrip), 전체화면
 *   시 툴바 자동 숨김, O 키/버튼 오버뷰 그리드(SlideOverview), 브라우저 인쇄
 *   (→ PDF 저장)를 지원한다.
 */
export default function SlideDeck({
  markdown = '',
  existingTitles,
  resolveImageSrc,
  onClose,
  directiveRenderers,
  initialInk,
  onSaveInk,
  formatClock,
}: SlideDeckProps) {
  const {t} = useMarkdownI18n();
  const deck = useMemo(() => parseSlideDeck(markdown), [markdown]);
  const slides = deck.slides;
  const containerRef = useRef<HTMLDivElement>(null);

  const [index, setIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isOverview, setIsOverview] = useState(false);
  const [toolbarHidden, setToolbarHidden] = useState(false);

  // 포인터 도구와 잉크 설정. 색·굵기는 도구별로 따로 기억한다 — 형광펜을 쓰다
  // 펜으로 돌아왔을 때 노란 20px 이 따라오면 안 된다.
  const [tool, setTool] = useState<SlideshowTool>('arrow');
  const [inkColor, setInkColor] = useState(DEFAULT_INK_COLOR);
  const [inkWidth, setInkWidth] = useState(DEFAULT_INK_WIDTH);
  const [inkVisible, setInkVisible] = useState(true);
  const [cursorMode, setCursorMode] = useState<SlideCursorMode>('auto');

  // 화면 가림(B/W)과 확대. 확대 중심은 논리 좌표이고, 돋보기는 그 중심을
  // 고르는 중간 단계다.
  const [blank, setBlank] = useState<'black' | 'white' | null>(null);
  const [zoom, setZoom] = useState(1);
  const [zoomOrigin, setZoomOrigin] = useState<InkPoint>({
    x: SLIDE_WIDTH / 2,
    y: SLIDE_HEIGHT / 2,
  });
  const [magnifier, setMagnifier] = useState(false);

  // 번호 + Enter 로 이동 (PowerPoint 와 같다). 입력 중인 숫자는 우하단 배지로
  // 보여 주고, 잠시 손을 놓으면 스스로 지워진다.
  const [gotoBuffer, setGotoBuffer] = useState('');
  // 직전에 보던 슬라이드. "마지막으로 본 슬라이드" 메뉴 한 칸짜리 히스토리다.
  const [lastIndex, setLastIndex] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  // 발표자 보기는 별도 창에 **같은 React 트리로** 렌더된다 (포털). 그래서
  // 슬라이드 index·잉크·타이머를 창끼리 맞출 프로토콜이 필요 없다.
  const presenter = usePopupWindow();
  const timer = usePresentationTimer(true);

  const total = slides.length;
  const current = Math.min(index, Math.max(total - 1, 0));
  // 툴바는 전체화면에서 마우스가 멈췄을 때만 숨긴다. 그리는 중에는 커서를
  // 감추지 않는다 — 펜 끝이 어디인지 보이지 않으면 그릴 수가 없다.
  const showToolbar = !isFullscreen || !toolbarHidden;
  const hideCursor =
    cursorMode === 'hidden' ||
    (cursorMode === 'auto' && !showToolbar && !isDrawingTool(tool)) ||
    tool === 'laser';

  // 슬라이드 본문 해시 — 저장한 잉크를 재배열된 덱 위로 되돌리는 열쇠다.
  const hashes = useMemo(() => slides.map(slide => hashSlide(slide.content)), [slides]);
  // 복원은 마운트 시점 한 번뿐이다 (useSlideInk 가 초기값만 읽는다). 게으른 초기값이라 뒤에 바뀐
  // `initialInk` · `slides` 를 따라가지 않는다.
  const [restored] = useState(() => restoreDeckInk(initialInk, slides));
  const ink = useSlideInk(hashes, restored);

  const inkTool = isInkTool(tool) ? tool : 'pen';
  const activeColor = inkColor[inkTool];
  const activeWidth = inkWidth[inkTool];

  // 도구를 집으면 잉크를 다시 보여 준다 — 숨겨 둔 채로 그리면 그린 것이
  // 어디로 갔는지 알 수 없다 (PowerPoint 도 같다).
  const pickTool = useCallback((next: SlideshowTool) => {
    setTool(next);
    if (isInkTool(next)) {
      setInkVisible(true);
    }
  }, []);

  /** `+`/`-` 가 오가는 배율 단계. 1 로 돌아오면 중심도 가운데로 되돌린다. */
  const stepZoom = useCallback((direction: 1 | -1) => {
    setZoom(value => {
      const at = ZOOM_STEPS.indexOf(value);
      // 목록에 없는 배율(돋보기가 정한 값)이면 가장 가까운 단계에서 출발한다.
      const from =
        at === -1
          ? ZOOM_STEPS.reduce(
              (best, step, position) =>
                Math.abs(step - value) < Math.abs(ZOOM_STEPS[best] - value)
                  ? position
                  : best,
              0
            )
          : at;
      const next = Math.min(Math.max(from + direction, 0), ZOOM_STEPS.length - 1);
      return ZOOM_STEPS[next];
    });
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setMagnifier(false);
    setZoomOrigin({x: SLIDE_WIDTH / 2, y: SLIDE_HEIGHT / 2});
  }, []);

  /** 슬라이드를 옮기면서 직전 위치를 기억한다 — 되돌아갈 곳이 생긴다. */
  const goTo = useCallback((next: number | ((value: number) => number)) => {
    setIndex(value => {
      const target = typeof next === 'function' ? next(value) : next;
      if (target !== value) {
        setLastIndex(value);
      }
      return target;
    });
  }, []);

  // 종료 확인 상태. `asking` 이 켜져 있는 동안 발표 화면은 그대로 유지된다.
  const [keepDialog, setKeepDialog] = useState<{
    asking: boolean;
    saving: boolean;
    error?: string;
  }>({asking: false, saving: false});

  /**
   * 발표를 끝내려는 모든 길이 지나는 한 지점 — 종료 버튼·Esc·컨텍스트 메뉴·
   * 발표자 보기. 남긴 잉크가 있고 저장할 수 있는 화면이면 먼저 묻는다.
   */
  const requestClose = useCallback(() => {
    if (ink.dirty && onSaveInk) {
      setKeepDialog({asking: true, saving: false});
      return;
    }
    onClose?.();
  }, [ink.dirty, onSaveInk, onClose]);

  /** "유지" — 저장이 끝나야 발표가 닫힌다. 실패하면 덱을 그대로 둔다. */
  const keepInk = useCallback(async () => {
    const document = serializeDeckInk(ink.deck);
    // 서버 CHECK 와 같은 값으로 미리 재서, 확실히 실패할 왕복을 아낀다.
    if (inkByteSize(document) > MAX_INK_BYTES) {
      setKeepDialog({asking: true, saving: false, error: t('wikiSlides.ink.tooLarge')});
      return;
    }

    setKeepDialog({asking: true, saving: true});
    try {
      await onSaveInk?.(isInkEmpty(ink.deck) ? null : document);
      setKeepDialog({asking: false, saving: false});
      onClose?.();
    } catch (error) {
      setKeepDialog({
        asking: true,
        saving: false,
        error: errorMessage(error, t('wikiSlides.ink.saveFailed')),
      });
    }
  }, [ink.deck, onSaveInk, onClose, t]);

  /** 발표자 보기 창을 연다. 브라우저가 막으면 그 사실을 알려 준다. */
  const openPresenter = useCallback(() => {
    presenter.open({
      name: 'cvp-slide-presenter',
      width: 1100,
      height: 760,
      title: t('wikiSlides.presenter.title'),
    });
  }, [presenter, t]);

  const goPrev = useCallback(() => goTo(value => Math.max(value - 1, 0)), [goTo]);
  const goNext = useCallback(
    () => goTo(value => Math.min(value + 1, total - 1)),
    [goTo, total]
  );

  /**
   * 스테이지를 누르면 다음 장이다. 단 스테이지 안의 단추 · 링크(아래 도구 줄, 본문의 위키 링크)를 누른 클릭이
   * 거품으로 올라온 것은 넘기기가 아니다 — 원본은 이것을 거르지 않아 도구 줄의 "이전" 이 제자리, "발표자
   * 보기" 가 한 장 넘김이 되었다.
   */
  const handleStageClick = useCallback(
    (event: React.MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('button, a, input, select, textarea, [role="button"]')
      ) {
        return;
      }
      goNext();
    },
    [goNext]
  );

  /** 직전에 보던 슬라이드로. 돌아갈 곳이 없으면 undefined 라 메뉴가 잠긴다. */
  const goLastViewed = useCallback(() => {
    if (lastIndex === null) {
      return;
    }
    goTo(lastIndex);
  }, [goTo, lastIndex]);

  const toggleFullscreen = useCallback(() => {
    const node = containerRef.current;
    if (!node) {
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void node.requestFullscreen?.();
    }
  }, []);

  const handlePrint = useCallback(() => window.print(), []);

  // 전체화면 상태를 브라우저 이벤트와 동기화 (Esc 로 빠져나온 경우 포함)
  useEffect(() => {
    const handler = () => {
      const fullscreen = Boolean(document.fullscreenElement);
      setIsFullscreen(fullscreen);
      // 진입 직후엔 툴바를 보인 상태로 시작한다 (이벤트 핸들러라 setState 허용)
      setToolbarHidden(false);
    };
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // 전체화면에서 마우스가 멈추면 툴바를 숨기고, 움직이면 다시 보인다.
  // effect 본문에서 직접 setState 하지 않도록 타이머/핸들러 안에서만 갱신한다.
  useEffect(() => {
    if (!isFullscreen) {
      return;
    }
    let timer = setTimeout(() => setToolbarHidden(true), 2500);
    const reveal = () => {
      setToolbarHidden(false);
      clearTimeout(timer);
      timer = setTimeout(() => setToolbarHidden(true), 2500);
    };
    window.addEventListener('mousemove', reveal);
    return () => {
      window.removeEventListener('mousemove', reveal);
      clearTimeout(timer);
    };
  }, [isFullscreen]);

  // 팝업이 막힌 것은 화면에 아무 변화가 없는 실패다 — 말해 주지 않으면
  // 사용자는 버튼이 고장 난 줄 안다.
  useEffect(() => {
    if (presenter.blocked) {
      toast.error(t('wikiSlides.presenter.popupBlocked'));
    }
  }, [presenter.blocked, t]);

  // 번호 입력 버퍼는 잠시 손을 놓으면 스스로 지워진다. 그러지 않으면 한참 뒤에
  // 누른 숫자가 옛 자릿수 뒤에 붙어 엉뚱한 곳으로 간다.
  useEffect(() => {
    if (gotoBuffer === '') {
      return;
    }
    const timer = setTimeout(() => setGotoBuffer(''), GOTO_BUFFER_MS);
    return () => clearTimeout(timer);
  }, [gotoBuffer]);

  // 키보드 — 탐색과 보조 도구를 한 디스패처가 맡는다. 키 글자는 전부
  // constants/slideshow 에서 나온다(도움말·메뉴 표기와 같은 출처).
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      // 글자를 입력하는 자리에서는 단축키를 삼키지 않는다.
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      const helpKey = key === SLIDESHOW_KEYS.help || key === SLIDESHOW_KEYS.helpAlias;

      // 유지 확인이 열려 있는 동안에는 그 대답 말고 할 일이 없다.
      if (keepDialog.asking) {
        return;
      }

      // 단축키 표가 열려 있는 동안에는 그 뒤의 슬라이드를 건드리지 않는다 —
      // 표를 읽는 사이에 슬라이드가 넘어가면 읽던 자리를 잃는다. 연 키로 다시
      // 닫을 수는 있어야 하고, Esc 는 Radix 다이얼로그가 스스로 처리한다.
      if (helpOpen) {
        if (helpKey) {
          event.preventDefault();
          setHelpOpen(false);
        }
        return;
      }

      // 화면을 가린 동안에는 거의 모든 키가 "가림 풀기" 다 (PowerPoint 와 같다).
      // 예외는 둘뿐 — B/W 는 가림을 서로 바꾸고, Esc 는 아래 체인이 맡는다.
      if (blank !== null && event.key !== 'Escape') {
        event.preventDefault();
        if (key === SLIDESHOW_KEYS.blankBlack || key === SLIDESHOW_KEYS.blankWhite) {
          const wanted = key === SLIDESHOW_KEYS.blankBlack ? 'black' : 'white';
          setBlank(value => (value === wanted ? null : wanted));
          return;
        }
        setBlank(null);
        return;
      }

      // Ctrl 조합 먼저 — 도구 별칭과 실행 취소가 여기 모여 있다.
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') {
          event.preventDefault();
          if (event.shiftKey) {
            ink.redo(current);
          } else {
            ink.undo(current);
          }
          return;
        }
        if (key === 'y') {
          event.preventDefault();
          ink.redo(current);
          return;
        }
        if (key === 'm') {
          event.preventDefault();
          setInkVisible(value => !value);
          return;
        }
        // PowerPoint 호환 별칭. 브라우저가 선점한 조합(Ctrl+P 인쇄 등)은
        // preventDefault 로 막아 보되, 막지 못해도 단일 키가 정답으로 남는다.
        const aliased = toolForCtrlKey(key);
        if (aliased) {
          event.preventDefault();
          pickTool(aliased);
        }
        return;
      }

      // Shift 조합 — 현재 슬라이드의 잉크를 모두 지운다.
      if (event.shiftKey && key === 'e') {
        event.preventDefault();
        ink.clearSlide(current);
        return;
      }

      switch (event.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          event.preventDefault();
          goNext();
          return;
        case 'ArrowLeft':
        case 'PageUp':
          event.preventDefault();
          goPrev();
          return;
        case 'Home':
          event.preventDefault();
          goTo(0);
          return;
        case 'End':
          event.preventDefault();
          goTo(Math.max(total - 1, 0));
          return;
        case 'Enter':
          if (gotoBuffer !== '') {
            event.preventDefault();
            // 1-based 로 입력받아 범위 안으로 자른다.
            goTo(Math.min(Math.max(Number(gotoBuffer) - 1, 0), total - 1));
            setGotoBuffer('');
          }
          return;
        case 'Backspace':
          event.preventDefault();
          if (gotoBuffer !== '') {
            setGotoBuffer(value => value.slice(0, -1));
            return;
          }
          goLastViewed();
          return;
        case 'Escape':
          // Esc 는 한 번에 한 단계만 내려간다. 순서는 "화면을 덮고 있는
          // 것부터" — 번호 입력 → 가림 → 확대 → 도구 → 오버뷰 → 종료.
          if (gotoBuffer !== '') {
            setGotoBuffer('');
            return;
          }
          if (blank !== null) {
            setBlank(null);
            return;
          }
          if (magnifier || zoom > 1) {
            resetZoom();
            return;
          }
          if (tool !== 'arrow') {
            setTool('arrow');
            return;
          }
          if (isOverview) {
            setIsOverview(false);
            return;
          }
          // 전체화면 중이면 브라우저가 먼저 해제하므로 발표는 유지한다
          if (!document.fullscreenElement) {
            requestClose();
          }
          return;
        default:
          break;
      }

      if (key === SLIDESHOW_KEYS.overview || key === SLIDESHOW_KEYS.overviewAlias) {
        event.preventDefault();
        setIsOverview(value => !value);
        return;
      }
      if (key === SLIDESHOW_KEYS.fullscreen) {
        event.preventDefault();
        toggleFullscreen();
        return;
      }
      if (key === SLIDESHOW_KEYS.blankBlack || key === SLIDESHOW_KEYS.blankWhite) {
        event.preventDefault();
        const wanted = key === SLIDESHOW_KEYS.blankBlack ? 'black' : 'white';
        setBlank(value => (value === wanted ? null : wanted));
        return;
      }
      if (key === SLIDESHOW_KEYS.presenter) {
        event.preventDefault();
        if (presenter.container) {
          presenter.close();
        } else {
          openPresenter();
        }
        return;
      }
      if (key === SLIDESHOW_KEYS.magnifier) {
        event.preventDefault();
        setMagnifier(value => !value);
        return;
      }
      // 숫자는 이동 버퍼로 모은다. 단 버퍼가 비어 있을 때의 `0` 은 배율
      // 되돌리기다 — 0번 슬라이드는 없으므로 자릿수로 읽을 이유가 없다.
      if (/^[0-9]$/.test(key) && !(key === '0' && gotoBuffer === '')) {
        event.preventDefault();
        setGotoBuffer(value => (value + key).slice(0, 4));
        return;
      }
      if (helpKey) {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      // `+` 는 Shift 없이도 오도록 `=` 자판을 함께 받는다.
      if (key === SLIDESHOW_KEYS.zoomIn || key === '=') {
        event.preventDefault();
        stepZoom(1);
        return;
      }
      if (key === SLIDESHOW_KEYS.zoomOut) {
        event.preventDefault();
        stepZoom(-1);
        return;
      }
      if (key === SLIDESHOW_KEYS.zoomReset) {
        event.preventDefault();
        resetZoom();
        return;
      }

      const picked = toolForKey(key);
      if (picked) {
        event.preventDefault();
        pickTool(picked);
      }
    };
    window.addEventListener('keydown', handler);
    // 발표자 보기 창에서 누른 키도 같은 디스패처를 지나야 한다 — 발표자는
    // 그 창을 보고 있고, 본창은 청중 화면이라 포커스가 없다.
    const popup = presenter.container?.ownerDocument.defaultView;
    popup?.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      popup?.removeEventListener('keydown', handler);
    };
  }, [
    goNext,
    goPrev,
    total,
    requestClose,
    isOverview,
    tool,
    current,
    ink,
    pickTool,
    toggleFullscreen,
    blank,
    zoom,
    magnifier,
    stepZoom,
    resetZoom,
    goTo,
    goLastViewed,
    gotoBuffer,
    helpOpen,
    presenter,
    openPresenter,
    keepDialog.asking,
  ]);

  return (
    <div
      ref={containerRef}
      className="slidedeck-root fixed inset-0 z-50 flex flex-col bg-background"
    >
      {/*
        인쇄 전용 규칙 (발표 중에만 마운트되므로 @page 가 일반 페이지 인쇄엔 영향 없음):
        - 인쇄 DOM 을 body 직속 포털로 올리고, 나머지 앱을 display:none 으로 완전히
          제거해 인쇄 흐름 높이를 슬라이드 페이지들만으로 결정한다(빈 페이지 방지).
        - 페이지 크기를 슬라이드 캔버스(960×540)와 정확히 일치시켜 화면과 동일 출력.
        - print-color-adjust: exact 로 배경/그라디언트/액센트 유지.
        - 다크 모드여도 라이트 팔레트를 강제(인쇄물 가독성).
      */}
      <style>{`
        @media print {
          @page { size: 960px 540px; margin: 0; }
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body > *:not(.slidedeck-print-portal) { display: none !important; }
          .slidedeck-print-portal {
            display: block !important;
            color-scheme: light;
            --background: #fafafa; --foreground: #171717;
            --card: #ffffff; --card-foreground: #171717;
            --popover: #ffffff; --popover-foreground: #171717;
            --primary: #171717; --primary-foreground: #ffffff;
            --secondary: #f5f5f5; --secondary-foreground: #171717;
            --muted: #f5f5f5; --muted-foreground: #4d4d4d;
            --accent: #f5f5f5; --accent-foreground: #171717;
            --border: #ebebeb; --input: #ebebeb; --ring: #171717;
          }
          .slidedeck-print-portal, .slidedeck-print-portal * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .slidedeck-print-page {
            width: 960px; height: 540px; overflow: hidden;
            break-after: page; page-break-after: always; break-inside: avoid;
          }
          .slidedeck-print-page:last-child {
            break-after: auto; page-break-after: auto;
          }
          .slidedeck-print-canvas { width: 960px; height: 540px; }
        }
      `}</style>

      {/* 화면용 툴바 — 전체화면에서 마우스가 멈추면 페이드아웃 */}
      <header
        className={`slidedeck-screen flex items-center gap-2 border-b border-border px-4 py-2 transition-opacity duration-300 ${
          showToolbar ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <Button variant="ghost" size="sm" onClick={requestClose}>
          <X className="h-4 w-4" />
          {t('wikiSlides.exit')}
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={t('wikiSlides.prev')}
            onClick={goPrev}
            disabled={current <= 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={t('wikiSlides.next')}
            onClick={goNext}
            disabled={current >= total - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="ml-1 h-8 w-8"
            aria-label={t('wikiSlides.overview')}
            aria-pressed={isOverview}
            onClick={() => setIsOverview(value => !value)}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={t('wikiSlides.exportPdf')}
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={
              isFullscreen ? t('wikiSlides.exitFullscreen') : t('wikiSlides.fullscreen')
            }
            onClick={toggleFullscreen}
          >
            {isFullscreen ? (
              <Minimize className="h-4 w-4" />
            ) : (
              <Maximize className="h-4 w-4" />
            )}
          </Button>
        </div>
      </header>

      {/* 화면용 현재 슬라이드 — 고정 비율 캔버스에 렌더 */}
      <SlideContextMenu
        current={current}
        total={total}
        tool={tool}
        onToolChange={pickTool}
        color={activeColor}
        onColorChange={value => setInkColor(colors => ({...colors, [inkTool]: value}))}
        inkVisible={inkVisible}
        onInkVisibleChange={setInkVisible}
        hasInk={ink.hasInk(current)}
        onClearSlide={() => ink.clearSlide(current)}
        cursorMode={cursorMode}
        onCursorModeChange={setCursorMode}
        blank={blank}
        onBlankChange={setBlank}
        onPrev={goPrev}
        onNext={goNext}
        onLastViewed={lastIndex === null ? undefined : goLastViewed}
        onOverview={() => setIsOverview(value => !value)}
        onMagnifier={() => setMagnifier(value => !value)}
        onPresenter={presenter.container ? presenter.close : openPresenter}
        onHelp={() => setHelpOpen(true)}
        onExit={requestClose}
      >
        <main
          className={`slidedeck-screen relative flex min-h-0 flex-1 overflow-hidden ${
            hideCursor ? 'cursor-none' : 'cursor-default'
          }`}
          // 도구를 들고 있으면 스테이지 클릭이 슬라이드를 넘기지 않는다 — 그리려고
          // 누른 것이 곧 다음 장이 되면 잉크를 남길 수가 없다. 확대·돋보기·가림
          // 중에도 마찬가지다(그 클릭은 영역을 고르거나 가림을 푸는 것이다).
          onClick={
            isOverview || tool !== 'arrow' || magnifier || zoom > 1 || blank !== null
              ? undefined
              : handleStageClick
          }
        >
          {total === 0 ? (
            <p className="m-auto text-center text-muted-foreground">
              {t('wikiSlides.empty')}
            </p>
          ) : (
            <>
              <SlideScaler
                className="p-6"
                zoom={zoom}
                origin={zoomOrigin}
                // 확대 상태에서 화살표 도구일 때만 끌어서 옮긴다 — 펜을 들고
                // 있으면 같은 드래그가 획이어야 한다.
                pannable={tool === 'arrow' && !magnifier}
                onPan={delta =>
                  setZoomOrigin(origin => ({
                    x: origin.x - delta.x,
                    y: origin.y - delta.y,
                  }))
                }
              >
                <SlideTransition
                  index={current}
                  transition={
                    slides[current].config.transition ?? deck.config.transition
                  }
                >
                  <SlideView
                    slide={slides[current]}
                    existingTitles={existingTitles}
                    resolveImageSrc={resolveImageSrc}
                    directiveRenderers={directiveRenderers}
                  />
                </SlideTransition>
                {/*
                잉크는 전환 애니메이션 **바깥** 이다. 안에 넣으면 슬라이드와 함께
                미끄러져 들어오는데, PowerPoint 의 잉크는 화면에 고정되어 있다.
              */}
                <SlideInkLayer
                  strokes={ink.strokesOf(current)}
                  tool={tool}
                  color={activeColor}
                  width={activeWidth}
                  visible={inkVisible}
                  onStrokeEnd={stroke => ink.addStroke(current, stroke)}
                  onErase={ids => ink.eraseStrokes(current, ids)}
                />
                <SlideLaserPointer active={tool === 'laser'} color={inkColor.pen} />
                {magnifier && (
                  <SlideZoomPicker
                    zoom={MAGNIFIER_ZOOM}
                    onPick={center => {
                      setZoomOrigin(center);
                      setZoom(MAGNIFIER_ZOOM);
                      setMagnifier(false);
                    }}
                  />
                )}
              </SlideScaler>
              <SlideProgress current={current} total={total} />
              {gotoBuffer !== '' && (
                <div
                  data-testid="slide-goto-badge"
                  className="pointer-events-none absolute bottom-8 right-5 z-10 rounded-md border border-border/60 bg-background/90 px-3 py-1.5 text-lg font-semibold tabular-nums shadow-sm backdrop-blur"
                >
                  {t('wikiSlides.goto.badge', {number: gotoBuffer})}
                </div>
              )}
              <div
                className={`transition-opacity duration-300 ${
                  showToolbar ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                <SlideControlStrip
                  current={current}
                  total={total}
                  tool={tool}
                  onToolChange={pickTool}
                  color={activeColor}
                  onColorChange={value =>
                    setInkColor(colors => ({...colors, [inkTool]: value}))
                  }
                  width={activeWidth}
                  onWidthChange={value =>
                    setInkWidth(widths => ({...widths, [inkTool]: value}))
                  }
                  inkVisible={inkVisible}
                  onInkVisibleChange={setInkVisible}
                  hasInk={ink.hasInk(current)}
                  onClearSlide={() => ink.clearSlide(current)}
                  canUndo={ink.canUndo(current)}
                  onUndo={() => ink.undo(current)}
                  onPrev={goPrev}
                  onNext={goNext}
                  onOverview={() => setIsOverview(value => !value)}
                  magnifier={magnifier}
                  onMagnifierToggle={() => setMagnifier(value => !value)}
                  blank={blank}
                  onBlankChange={setBlank}
                  cursorMode={cursorMode}
                  onCursorModeChange={setCursorMode}
                  presenterOpen={presenter.container !== null}
                  onPresenterToggle={
                    presenter.container ? presenter.close : openPresenter
                  }
                />
              </div>
              {blank !== null && (
                <button
                  type="button"
                  data-testid="slide-blank"
                  aria-label={t(
                    blank === 'black'
                      ? 'wikiSlides.screen.black'
                      : 'wikiSlides.screen.white'
                  )}
                  onClick={() => setBlank(null)}
                  className={`absolute inset-0 z-20 ${
                    blank === 'black' ? 'bg-black' : 'bg-white'
                  }`}
                />
              )}
              {isOverview && (
                <SlideOverview
                  slides={slides}
                  current={current}
                  ink={ink.deck}
                  existingTitles={existingTitles}
                  resolveImageSrc={resolveImageSrc}
                  directiveRenderers={directiveRenderers}
                  onSelect={selected => {
                    setIndex(selected);
                    setIsOverview(false);
                  }}
                  onClose={() => setIsOverview(false)}
                />
              )}
            </>
          )}
        </main>
      </SlideContextMenu>

      <SlideShortcutsHelp open={helpOpen} onOpenChange={setHelpOpen} />

      <SlideInkKeepDialog
        open={keepDialog.asking}
        saving={keepDialog.saving}
        error={keepDialog.error}
        onKeep={() => void keepInk()}
        onDiscard={() => {
          setKeepDialog({asking: false, saving: false});
          onClose?.();
        }}
        onCancel={() => setKeepDialog({asking: false, saving: false})}
      />

      {presenter.container &&
        createPortal(
          <SlidePresenterView
            slides={slides}
            current={current}
            strokes={ink.strokesOf(current)}
            existingTitles={existingTitles}
            resolveImageSrc={resolveImageSrc}
            directiveRenderers={directiveRenderers}
            elapsedMs={timer.elapsedMs}
            timerRunning={timer.running}
            onTimerToggle={timer.running ? timer.pause : timer.start}
            onTimerReset={timer.reset}
            onPrev={goPrev}
            onNext={goNext}
            onClose={presenter.close}
            formatClock={formatClock}
          />,
          presenter.container
        )}

      {/*
        인쇄 전용: 모든 슬라이드를 한 장씩. body 직속 포털로 렌더해 인쇄 시
        나머지 앱과 흐름 높이를 분리한다(1슬라이드 → 정확히 1페이지).
      */}
      {createPortal(
        <div className="slidedeck-print-portal hidden">
          {slides.map((slide, slideIndex) => (
            <div key={slideIndex} className="slidedeck-print-page">
              <div className="slidedeck-print-canvas relative">
                <SlideView
                  slide={slide}
                  existingTitles={existingTitles}
                  resolveImageSrc={resolveImageSrc}
                  directiveRenderers={directiveRenderers}
                />
                {/* 인쇄는 저장 여부와 무관하게 지금 화면의 잉크를 찍는다. */}
                <SlideInkLayer strokes={ink.strokesOf(slideIndex)} readOnly />
              </div>
            </div>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
