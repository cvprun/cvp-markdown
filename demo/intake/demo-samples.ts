/**
 * 빈 화면에서 바로 고르는 데모 견본. 파일은 `public/samples/` 에 있고(출처와 라이선스는
 * `public/samples/LICENSES.md`), 고르면 받아서 놓은 파일과 같은 길(`ingestFiles`)로 넣는다. 저장소마다 다른 목록은
 * `~/intake/samples` 에 둔다.
 */
export interface DemoSampleSet {
  /** 이름 · 설명 문구의 키(`demoSamples.sets.<id>.name` · `.description`). */
  id: string;
  /** `public/samples/` 아래의 경로. 파일 이름이 문서 제목 · 그림 이름이 된다. */
  files: readonly string[];
  /** 파일 크기의 합(카드에 보인다). 시험이 실제 파일과 맞춘다. */
  bytes: number;
  /** 원본의 라이선스 이름과 출처 주소. */
  license: string;
  source: string;
}

export function sampleUrl(path: string): string {
  return `${import.meta.env.BASE_URL}samples/${path
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
}

/** 묶음의 파일을 모두 받아 `File` 로 돌려준다. 하나라도 받지 못하면 던진다. */
export function fetchSampleSet(set: DemoSampleSet): Promise<File[]> {
  return Promise.all(
    set.files.map(async path => {
      const response = await fetch(sampleUrl(path));
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      const blob = await response.blob();
      return new File([blob], path.slice(path.lastIndexOf('/') + 1), {type: blob.type});
    })
  );
}
