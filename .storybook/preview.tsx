import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';

import type {Preview} from '@storybook/react-vite';

import {markdownI18n} from '@cvprun/markdown/react';

import '@cvprun/markdown/style.css';

// 라이브러리의 문구 묶음을 등록한다(docs/guides/api.md "문구").
void i18n.use(initReactI18next).init({
  resources: {
    ko: {[markdownI18n.ns]: markdownI18n.resources.ko},
    en: {[markdownI18n.ns]: markdownI18n.resources.en},
  },
  ns: [markdownI18n.ns],
  defaultNS: markdownI18n.ns,
  lng: 'ko',
  fallbackLng: 'en',
  supportedLngs: ['ko', 'en'],
  interpolation: {escapeValue: false},
  initAsync: false,
});

const preview: Preview = {
  globalTypes: {
    theme: {
      description: '테마',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          {value: 'light', title: 'Light', icon: 'sun'},
          {value: 'dark', title: 'Dark', icon: 'moon'},
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      description: '언어',
      toolbar: {
        title: 'Language',
        icon: 'globe',
        items: [
          {value: 'ko', title: '한국어'},
          {value: 'en', title: 'English'},
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {theme: 'light', locale: 'ko'},
  parameters: {
    layout: 'padded',
    controls: {matchers: {color: /(background|color)$/i, date: /Date$/i}},
  },
  beforeEach: async ({globals}) => {
    // 라이브러리의 토큰은 `.dark` 아래에서 어두운 값으로 바뀐다(theme.css).
    document.documentElement.classList.toggle('dark', globals.theme === 'dark');
    await i18n.changeLanguage(globals.locale as string);
  },
};

export default preview;
