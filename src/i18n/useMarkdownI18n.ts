import {useTranslation} from 'react-i18next';

/** 마크다운 라이브러리의 i18next 네임스페이스. host 가 `markdownI18n` 으로 등록한다. */
export const I18N_NS = 'cvpMarkdown';

/**
 * 라이브러리 화면의 문구. 키는 office.cvp.run 의 것(`wikiView.…` · `wikiSlides.…` 등) 그대로이고 문구는
 * 이 라이브러리의 `locales/*.json` 에 있다.
 */
export function useMarkdownI18n() {
  const {t, i18n} = useTranslation(I18N_NS);
  return {t, i18n};
}
