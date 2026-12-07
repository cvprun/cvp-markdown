import {useCallback, useEffect, useRef, useState} from 'react';

interface OpenOptions {
  /** `window.open` 의 창 이름. 같은 이름으로 다시 열면 그 창을 재사용한다. */
  name: string;
  width?: number;
  height?: number;
  /** 창 제목 (`document.title`). */
  title?: string;
}

export interface PopupWindowController {
  /** 포털을 붙일 컨테이너. 창이 없으면 null. */
  container: HTMLElement | null;
  open: (options: OpenOptions) => void;
  close: () => void;
  /** 브라우저가 팝업을 막았는가. 다음 `open` 에서 초기화된다. */
  blocked: boolean;
}

/**
 * 별도 창을 열고 그 안의 `<body>` 를 React 포털 컨테이너로 돌려준다.
 *
 * 발표자 보기를 별도 라우트가 아니라 포털로 만드는 이유: 같은 React 트리에
 * 머무르므로 슬라이드 index·잉크·타이머를 동기화할 프로토콜이 필요 없고, 멤버
 * 화면과 공개 링크가 각각 인증을 다시 통과할 일도 없다. React 17+ 는 포털
 * 컨테이너에도 이벤트를 위임하므로 팝업 안의 클릭이 그대로 동작한다.
 *
 * 스타일시트는 열린 창에 복제한다 — 팝업은 부모의 CSS 를 물려받지 않는다.
 * `<html>` 의 클래스(다크 모드)도 함께 옮긴다.
 */
export function usePopupWindow(onClosed?: () => void): PopupWindowController {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [blocked, setBlocked] = useState(false);
  const windowRef = useRef<Window | null>(null);
  /**
   * 최신 콜백을 담아 둔다 — `open` 을 콜백에 의존하게 만들면 부모가 넘긴
   * 함수가 바뀔 때마다 창을 다시 여는 effect 가 생긴다. 대입은 렌더가 아니라
   * effect 안에서 한다(`react-hooks/purity`).
   */
  const closedRef = useRef(onClosed);
  useEffect(() => {
    closedRef.current = onClosed;
  }, [onClosed]);

  const close = useCallback(() => {
    windowRef.current?.close();
    windowRef.current = null;
    setContainer(null);
  }, []);

  const open = useCallback(({name, width = 1024, height = 720, title}: OpenOptions) => {
    setBlocked(false);
    const popup = window.open('', name, `popup=yes,width=${width},height=${height}`);
    if (!popup) {
      setBlocked(true);
      return;
    }

    windowRef.current = popup;
    if (title) {
      popup.document.title = title;
    }

    // 부모의 스타일시트를 통째로 옮긴다. 링크는 href 로, 인라인은 텍스트로.
    for (const node of Array.from(
      document.querySelectorAll('link[rel="stylesheet"], style')
    )) {
      popup.document.head.appendChild(node.cloneNode(true));
    }
    popup.document.documentElement.className = document.documentElement.className;
    popup.document.body.className = document.body.className;

    const handleUnload = () => {
      windowRef.current = null;
      setContainer(null);
      closedRef.current?.();
    };
    popup.addEventListener('beforeunload', handleUnload);

    setContainer(popup.document.body);
  }, []);

  // 발표를 끝내거나 페이지를 떠나면 남은 창을 데리고 나간다.
  useEffect(() => () => windowRef.current?.close(), []);

  return {container, open, close, blocked};
}
