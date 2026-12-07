import en from '@/i18n/locales/en.json';
import ko from '@/i18n/locales/ko.json';
import {I18N_NS} from '@/i18n/useMarkdownI18n';

/**
 * host 가 i18next 에 등록할 문구 묶음(docs/guides/api.md "문구"). `ns` 네임스페이스에 `resources.ko` ·
 * `resources.en` 을 넣는다.
 */
export const markdownI18n = {ns: I18N_NS, resources: {ko, en}} as const;
