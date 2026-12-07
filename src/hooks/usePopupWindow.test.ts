import {act, renderHook} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {usePopupWindow} from '@/hooks/usePopupWindow';

/** window.open 이 돌려줄 가짜 창 — 실제 문서 조각을 들고 있어 포털 대상이 된다. */
function fakePopup() {
  const doc = document.implementation.createHTMLDocument('popup');
  const listeners: Record<string, Array<() => void>> = {};
  return {
    document: doc,
    close: vi.fn(),
    addEventListener: (type: string, handler: () => void) => {
      (listeners[type] ??= []).push(handler);
    },
    /** 사용자가 창을 닫은 상황을 흉내 낸다. */
    emit: (type: string) => listeners[type]?.forEach(handler => handler()),
  };
}

afterEach(() => vi.restoreAllMocks());

describe('usePopupWindow', () => {
  it('starts with no container', () => {
    const {result} = renderHook(() => usePopupWindow());
    expect(result.current.container).toBeNull();
    expect(result.current.blocked).toBe(false);
  });

  it('opens a window and hands back its body as the portal target', () => {
    const popup = fakePopup();
    vi.stubGlobal(
      'open',
      vi.fn(() => popup)
    );
    const {result} = renderHook(() => usePopupWindow());

    act(() => result.current.open({name: 'presenter', title: '발표자 보기'}));
    expect(result.current.container).toBe(popup.document.body);
    expect(popup.document.title).toBe('발표자 보기');
  });

  // 팝업은 부모의 CSS 를 물려받지 않는다 — 복제하지 않으면 민무늬 HTML 이 표시된다.
  it('copies the stylesheets and the theme class into the popup', () => {
    const style = document.createElement('style');
    style.textContent = '.slide {color: red}';
    document.head.appendChild(style);
    document.documentElement.classList.add('dark');

    const popup = fakePopup();
    vi.stubGlobal(
      'open',
      vi.fn(() => popup)
    );
    const {result} = renderHook(() => usePopupWindow());
    act(() => result.current.open({name: 'presenter'}));

    expect(popup.document.head.querySelectorAll('style').length).toBeGreaterThan(0);
    expect(popup.document.documentElement.className).toContain('dark');

    style.remove();
    document.documentElement.classList.remove('dark');
  });

  it('reports a blocked popup instead of crashing', () => {
    const onClosed = vi.fn();
    vi.stubGlobal(
      'open',
      vi.fn(() => null)
    );
    const {result} = renderHook(() => usePopupWindow(onClosed));

    act(() => result.current.open({name: 'presenter'}));
    expect(result.current.blocked).toBe(true);
    expect(result.current.container).toBeNull();
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('closes the window on request', () => {
    const popup = fakePopup();
    vi.stubGlobal(
      'open',
      vi.fn(() => popup)
    );
    const {result} = renderHook(() => usePopupWindow());

    act(() => result.current.open({name: 'presenter'}));
    act(() => result.current.close());
    expect(popup.close).toHaveBeenCalledOnce();
    expect(result.current.container).toBeNull();
  });

  // 사용자가 팝업을 직접 닫으면 본창이 그것을 알아야 버튼 상태가 맞는다.
  it('notices when the user closes the popup', () => {
    const onClosed = vi.fn();
    const popup = fakePopup();
    vi.stubGlobal(
      'open',
      vi.fn(() => popup)
    );
    const {result} = renderHook(() => usePopupWindow(onClosed));

    act(() => result.current.open({name: 'presenter'}));
    act(() => popup.emit('beforeunload'));
    expect(onClosed).toHaveBeenCalledOnce();
    expect(result.current.container).toBeNull();
  });

  it('takes the popup with it when the owner unmounts', () => {
    const popup = fakePopup();
    vi.stubGlobal(
      'open',
      vi.fn(() => popup)
    );
    const {result, unmount} = renderHook(() => usePopupWindow());

    act(() => result.current.open({name: 'presenter'}));
    unmount();
    expect(popup.close).toHaveBeenCalledOnce();
  });

  it('clears the blocked flag on the next attempt', () => {
    const popup = fakePopup();
    const open = vi.fn().mockReturnValueOnce(null).mockReturnValue(popup);
    vi.stubGlobal('open', open);
    const {result} = renderHook(() => usePopupWindow());

    act(() => result.current.open({name: 'presenter'}));
    expect(result.current.blocked).toBe(true);

    act(() => result.current.open({name: 'presenter'}));
    expect(result.current.blocked).toBe(false);
    expect(result.current.container).toBe(popup.document.body);
  });
});
