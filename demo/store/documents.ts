/**
 * 데모 앱의 메모리 스토어(docs/guides/demo-app.md). 서버 · 저장소가 없다. 새로 고치면 사라진다. 상태는 바꿀
 * 때마다 새 객체로 갈아 끼운다(`useSyncExternalStore` 가 참조로 바뀜을 안다).
 */
import {useSyncExternalStore} from 'react';

import {wikiTitleKey} from '@cvprun/markdown';
import type {WikiPageInkDocument} from '@cvprun/markdown/slides';

export interface Store<S> {
  getState(): S;
  setState(update: (state: S) => S): void;
  subscribe(listener: () => void): () => void;
}

export function createStore<S>(initial: S): Store<S> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    setState(update) {
      const next = update(state);
      if (next === state) return;
      state = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export interface DemoDocument {
  id: string;
  /** 위키링크가 가리키는 이름. 파일 이름에서 확장자를 뺀 것이다. */
  title: string;
  source: string;
  /** 발표를 마칠 때 "유지" 를 고른 잉크. */
  ink: WikiPageInkDocument | null;
  /** 받은 뒤나 마지막 내보내기 뒤에 고쳤는가. 참인 문서가 있으면 떠날 때 묻는다. */
  dirty: boolean;
}

/** 문서가 쓰는 그림. 파일 이름으로 찾는다. */
export interface DemoImage {
  name: string;
  /** `URL.createObjectURL` 의 주소. 지울 때 놓는다. */
  url: string;
}

export interface DocumentsState {
  /** 받은 순서. */
  documents: DemoDocument[];
  images: DemoImage[];
  openId: string | null;
}

export const EMPTY_STATE: DocumentsState = {documents: [], images: [], openId: null};

/** 앱이 쓰는 하나뿐인 스토어. 시험은 `createStore` 로 따로 만든다. */
export const documentsStore = createStore<DocumentsState>(EMPTY_STATE);

export type DocumentsStore = Store<DocumentsState>;

let sequence = 0;
function nextId(): string {
  sequence += 1;
  return `doc-${sequence}`;
}

/** 같은 제목인가. 위키링크와 같은 규칙(`wikiTitleKey`)으로 견준다. */
export function findByTitle(
  state: DocumentsState,
  title: string
): DemoDocument | undefined {
  const key = wikiTitleKey(title);
  return state.documents.find(doc => wikiTitleKey(doc.title) === key);
}

export interface AddResult {
  added: DemoDocument[];
  /** 이미 있는 제목이라 건너뛴 것. */
  duplicates: string[];
}

/**
 * 문서를 더한다. 이미 있는 제목(같은 묶음 안에서 앞선 것 포함)은 건너뛴다. 처음 더한 문서를 연다(열린 것이
 * 없을 때). 받은 문서는 고친 것이 아니다.
 */
export function addDocuments(
  store: DocumentsStore,
  inputs: readonly {title: string; source: string}[]
): AddResult {
  const result: AddResult = {added: [], duplicates: []};
  store.setState(state => {
    const documents = [...state.documents];
    for (const input of inputs) {
      if (findByTitle({...state, documents}, input.title)) {
        result.duplicates.push(input.title);
        continue;
      }
      const doc: DemoDocument = {
        id: nextId(),
        title: input.title,
        source: input.source,
        ink: null,
        dirty: false,
      };
      documents.push(doc);
      result.added.push(doc);
    }
    if (result.added.length === 0) return state;
    return {...state, documents, openId: state.openId ?? result.added[0].id};
  });
  return result;
}

/** 새 문서를 만들어 연다(끊어진 위키링크에서). 내보내지 않았으므로 고친 것으로 둔다. */
export function createDocument(
  store: DocumentsStore,
  title: string,
  source = `# ${title}\n`
): DemoDocument {
  const existing = findByTitle(store.getState(), title);
  if (existing) {
    openDocument(store, existing.id);
    return existing;
  }
  const doc: DemoDocument = {id: nextId(), title, source, ink: null, dirty: true};
  store.setState(state => ({
    ...state,
    documents: [...state.documents, doc],
    openId: doc.id,
  }));
  return doc;
}

function patchDocument(
  store: DocumentsStore,
  id: string,
  patch: (doc: DemoDocument) => DemoDocument
) {
  store.setState(state => {
    const index = state.documents.findIndex(doc => doc.id === id);
    if (index < 0) return state;
    const documents = [...state.documents];
    documents[index] = patch(documents[index]);
    return {...state, documents};
  });
}

export function updateSource(store: DocumentsStore, id: string, source: string) {
  patchDocument(store, id, doc =>
    doc.source === source ? doc : {...doc, source, dirty: true}
  );
}

export function setInk(
  store: DocumentsStore,
  id: string,
  ink: WikiPageInkDocument | null
) {
  patchDocument(store, id, doc => ({...doc, ink}));
}

export function markExported(store: DocumentsStore, id: string) {
  patchDocument(store, id, doc => (doc.dirty ? {...doc, dirty: false} : doc));
}

export function openDocument(store: DocumentsStore, id: string) {
  store.setState(state =>
    state.openId === id || !state.documents.some(doc => doc.id === id)
      ? state
      : {...state, openId: id}
  );
}

/** 문서 하나를 지운다. 열린 문서였으면 바로 앞(없으면 뒤)의 문서를 연다. */
export function removeDocument(store: DocumentsStore, id: string) {
  store.setState(state => {
    const index = state.documents.findIndex(doc => doc.id === id);
    if (index < 0) return state;
    const documents = state.documents.filter(doc => doc.id !== id);
    const neighbour = documents[Math.max(0, index - 1)] ?? null;
    return {
      ...state,
      documents,
      openId: state.openId === id ? (neighbour?.id ?? null) : state.openId,
    };
  });
}

/** 그림을 더한다. 이미 있는 이름은 건너뛰고 새 주소를 놓는다. 건너뛴 이름을 돌려준다. */
export function addImages(
  store: DocumentsStore,
  images: readonly DemoImage[]
): string[] {
  const duplicates: string[] = [];
  store.setState(state => {
    const next = [...state.images];
    for (const image of images) {
      if (next.some(other => other.name === image.name)) {
        duplicates.push(image.name);
        URL.revokeObjectURL(image.url);
        continue;
      }
      next.push(image);
    }
    return next.length === state.images.length ? state : {...state, images: next};
  });
  return duplicates;
}

/** 모두 지운다. 그림 주소를 놓는다. */
export function clearAll(store: DocumentsStore) {
  for (const image of store.getState().images) URL.revokeObjectURL(image.url);
  store.setState(() => EMPTY_STATE);
}

/** 고치고 내보내지 않은 문서가 있는가. */
export function hasUnsaved(state: DocumentsState): boolean {
  return state.documents.some(doc => doc.dirty);
}

/**
 * 문서의 그림 주소(`![](images/a.png)`)를 받은 그림의 object URL 로 바꾼다. 폴더 · `./` · 질의 문자열을 떼고
 * 파일 이름으로 찾는다. 없으면 `undefined` 다.
 */
export function findImage(state: DocumentsState, src: string): DemoImage | undefined {
  const name = decodeName(src.split(/[?#]/)[0].split('/').pop() ?? '');
  if (!name) return undefined;
  return (
    state.images.find(image => image.name === name) ??
    state.images.find(image => image.name.toLowerCase() === name.toLowerCase())
  );
}

function decodeName(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export function useDocuments(store: DocumentsStore = documentsStore): DocumentsState {
  return useSyncExternalStore(store.subscribe, store.getState);
}
