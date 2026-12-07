import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {
  classifyFile,
  ingestFiles,
  normalizeSource,
  titleFromFileName,
} from '~/intake/ingest';
import {createStore, EMPTY_STATE} from '~/store/documents';

let urls = 0;
beforeEach(() => {
  urls = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++urls}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function file(name: string, text = '') {
  return new File([text], name);
}

describe('classifyFile', () => {
  it.each([
    ['notes.md', 'document'],
    ['README.markdown', 'document'],
    ['todo.TXT', 'document'],
    ['chart.png', 'image'],
    ['photo.JPEG', 'image'],
    ['logo.svg', 'image'],
    ['anim.gif', 'image'],
    ['pic.webp', 'image'],
    ['data.csv', 'unknown'],
    ['Makefile', 'unknown'],
    ['.md', 'unknown'],
  ])('%s is %s', (name, kind) => {
    expect(classifyFile(name)).toBe(kind);
  });
});

describe('titleFromFileName', () => {
  it('drops the extension only', () => {
    expect(titleFromFileName('Getting Started.md')).toBe('Getting Started');
    expect(titleFromFileName('v1.2 notes.markdown')).toBe('v1.2 notes');
  });
});

describe('normalizeSource', () => {
  it('drops a BOM and unifies line breaks', () => {
    expect(normalizeSource('\uFEFF# A\r\nb\rc')).toBe('# A\nb\nc');
  });
});

describe('ingestFiles', () => {
  it('sorts a dropped folder into documents, images and unknown files', async () => {
    const store = createStore(EMPTY_STATE);
    const summary = await ingestFiles(store, [
      file('Home.md', '# Home\r\n\r\n[[Guide]]'),
      file('Guide.markdown', '# Guide'),
      file('chart.png'),
      file('data.csv'),
      file('.DS_Store'),
    ]);
    expect(summary).toEqual({
      added: ['Home', 'Guide'],
      duplicates: [],
      images: 1,
      imageDuplicates: [],
      skipped: ['data.csv'],
    });
    const state = store.getState();
    expect(state.documents[0].source).toBe('# Home\n\n[[Guide]]');
    expect(state.images).toEqual([{name: 'chart.png', url: 'blob:1'}]);
  });

  it('skips documents and images whose names are taken', async () => {
    const store = createStore(EMPTY_STATE);
    await ingestFiles(store, [file('Home.md', 'first'), file('a.png')]);
    const summary = await ingestFiles(store, [
      file('home.txt', 'second'),
      file('a.png'),
      file('Other.md', 'x'),
    ]);
    expect(summary.added).toEqual(['Other']);
    expect(summary.duplicates).toEqual(['home']);
    expect(summary.imageDuplicates).toEqual(['a.png']);
    expect(summary.images).toBe(0);
    expect(store.getState().documents[0].source).toBe('first');
  });
});
