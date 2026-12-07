/**
 * 놓거나 고른 파일을 문서 · 그림 · 모르는 것으로 가르고 스토어에 넣는다(docs/guides/demo-app.md).
 */
import {
  addDocuments,
  addImages,
  type DemoImage,
  type DocumentsStore,
} from '~/store/documents';

export type IntakeKind = 'document' | 'image' | 'unknown';

const DOCUMENT_EXTENSIONS = new Set(['md', 'markdown', 'txt']);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg']);

/** 파일 고르기 창이 보여 주는 형식. 놓기는 형식을 가리지 않고 받은 뒤 모르는 것을 알린다. */
export const ACCEPT = [...DOCUMENT_EXTENSIONS, ...IMAGE_EXTENSIONS]
  .map(ext => `.${ext}`)
  .join(',');

function extension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function classifyFile(name: string): IntakeKind {
  const ext = extension(name);
  if (DOCUMENT_EXTENSIONS.has(ext)) return 'document';
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  return 'unknown';
}

/** 파일 이름에서 확장자를 뺀 것이 문서 제목이다. */
export function titleFromFileName(name: string): string {
  const dot = name.lastIndexOf('.');
  return (dot <= 0 ? name : name.slice(0, dot)).trim() || name;
}

/** 문서 글자를 고른다: 앞머리의 BOM 을 떼고 줄바꿈을 `\n` 으로 맞춘다(내보낼 때도 `\n` 이다). */
export function normalizeSource(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

export interface IngestSummary {
  /** 더한 문서의 제목. */
  added: string[];
  /** 같은 제목이 있어 건너뛴 문서. */
  duplicates: string[];
  images: number;
  /** 같은 이름이 있어 건너뛴 그림. */
  imageDuplicates: string[];
  /** 모르는 형식이라 건너뛴 파일. 숨김 파일(`.DS_Store` 등)은 알리지 않는다. */
  skipped: string[];
}

export async function ingestFiles(
  store: DocumentsStore,
  files: readonly File[]
): Promise<IngestSummary> {
  const documents: {title: string; source: string}[] = [];
  const images: DemoImage[] = [];
  const skipped: string[] = [];
  for (const file of files) {
    const kind = classifyFile(file.name);
    if (kind === 'document') {
      documents.push({
        title: titleFromFileName(file.name),
        source: normalizeSource(await file.text()),
      });
    } else if (kind === 'image') {
      images.push({name: file.name, url: URL.createObjectURL(file)});
    } else if (!file.name.startsWith('.')) {
      skipped.push(file.name);
    }
  }
  const imageDuplicates = addImages(store, images);
  const {added, duplicates} = addDocuments(store, documents);
  return {
    added: added.map(doc => doc.title),
    duplicates,
    images: images.length - imageDuplicates.length,
    imageDuplicates,
    skipped,
  };
}
