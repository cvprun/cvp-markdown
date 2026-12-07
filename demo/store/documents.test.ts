import {afterEach, describe, expect, it, vi} from 'vitest';

import {
  addDocuments,
  addImages,
  clearAll,
  createDocument,
  createStore,
  EMPTY_STATE,
  findImage,
  hasUnsaved,
  markExported,
  openDocument,
  removeDocument,
  setInk,
  updateSource,
} from '~/store/documents';

function fresh() {
  return createStore(EMPTY_STATE);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('documents store', () => {
  it('adds documents in order and opens the first one', () => {
    const store = fresh();
    const {added, duplicates} = addDocuments(store, [
      {title: 'Home', source: '# Home'},
      {title: 'Guide', source: '# Guide'},
    ]);
    expect(added.map(doc => doc.title)).toEqual(['Home', 'Guide']);
    expect(duplicates).toEqual([]);
    const state = store.getState();
    expect(state.documents.map(doc => doc.title)).toEqual(['Home', 'Guide']);
    expect(state.openId).toBe(state.documents[0].id);
    expect(hasUnsaved(state)).toBe(false);
  });

  it('skips titles that already exist, case and spacing aside', () => {
    const store = fresh();
    addDocuments(store, [{title: 'Home', source: 'a'}]);
    const {added, duplicates} = addDocuments(store, [
      {title: 'home', source: 'b'},
      {title: 'New', source: 'c'},
      {title: 'new', source: 'd'},
    ]);
    expect(added.map(doc => doc.title)).toEqual(['New']);
    expect(duplicates).toEqual(['home', 'new']);
    expect(store.getState().documents.find(doc => doc.title === 'Home')?.source).toBe(
      'a'
    );
  });

  it('marks edits dirty until the document is exported', () => {
    const store = fresh();
    const [doc] = addDocuments(store, [{title: 'Home', source: 'a'}]).added;
    updateSource(store, doc.id, 'a');
    expect(hasUnsaved(store.getState())).toBe(false);
    updateSource(store, doc.id, 'b');
    expect(store.getState().documents[0]).toMatchObject({source: 'b', dirty: true});
    expect(hasUnsaved(store.getState())).toBe(true);
    markExported(store, doc.id);
    expect(hasUnsaved(store.getState())).toBe(false);
  });

  it('keeps ink per document', () => {
    const store = fresh();
    const [a, b] = addDocuments(store, [
      {title: 'A', source: ''},
      {title: 'B', source: ''},
    ]).added;
    const ink = {version: 1, slides: {}} as never;
    setInk(store, b.id, ink);
    expect(store.getState().documents.find(doc => doc.id === a.id)?.ink).toBeNull();
    expect(store.getState().documents.find(doc => doc.id === b.id)?.ink).toBe(ink);
  });

  it('creates a new unsaved document and opens it, or opens the existing one', () => {
    const store = fresh();
    addDocuments(store, [{title: 'Home', source: ''}]);
    const created = createDocument(store, 'Next Page');
    expect(created).toMatchObject({source: '# Next Page\n', dirty: true});
    expect(store.getState().openId).toBe(created.id);
    const home = createDocument(store, 'home');
    expect(home.title).toBe('Home');
    expect(store.getState().documents).toHaveLength(2);
    expect(store.getState().openId).toBe(home.id);
  });

  it('removes a document and opens its neighbour', () => {
    const store = fresh();
    const [a, b, c] = addDocuments(store, [
      {title: 'A', source: ''},
      {title: 'B', source: ''},
      {title: 'C', source: ''},
    ]).added;
    openDocument(store, b.id);
    removeDocument(store, b.id);
    expect(store.getState().documents.map(doc => doc.id)).toEqual([a.id, c.id]);
    expect(store.getState().openId).toBe(a.id);
    removeDocument(store, a.id);
    expect(store.getState().openId).toBe(c.id);
    removeDocument(store, c.id);
    expect(store.getState().openId).toBeNull();
  });

  it('keeps images by name and skips repeats, releasing their URLs', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const store = fresh();
    const skipped = addImages(store, [
      {name: 'a.png', url: 'blob:1'},
      {name: 'a.png', url: 'blob:2'},
    ]);
    expect(skipped).toEqual(['a.png']);
    expect(revoke).toHaveBeenCalledWith('blob:2');
    expect(findImage(store.getState(), './images/a.png?x=1')?.url).toBe('blob:1');
    expect(findImage(store.getState(), 'A.PNG')?.url).toBe('blob:1');
    expect(findImage(store.getState(), 'b.png')).toBeUndefined();
  });

  it('finds images whose names were URL-encoded in the document', () => {
    const store = fresh();
    addImages(store, [{name: 'my chart.png', url: 'blob:1'}]);
    expect(findImage(store.getState(), 'my%20chart.png')?.url).toBe('blob:1');
  });

  it('clears everything and releases image URLs', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const store = fresh();
    addDocuments(store, [{title: 'A', source: ''}]);
    addImages(store, [{name: 'a.png', url: 'blob:1'}]);
    clearAll(store);
    expect(store.getState()).toEqual(EMPTY_STATE);
    expect(revoke).toHaveBeenCalledWith('blob:1');
  });
});
