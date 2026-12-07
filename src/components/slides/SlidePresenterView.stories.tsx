import SlidePresenterView from '@/components/slides/SlidePresenterView';
import type {SlideSource} from '@/types/slides';

import type {Meta, StoryObj} from '@storybook/react-vite';

function slide(content: string, notes?: string): SlideSource {
  return {config: {layout: 'default', raw: {}}, content, notes};
}

const SLIDES = [
  slide(
    '# 분기 실적\n\n- 매출 12% 성장\n- 신규 고객 34곳',
    '여기서 그래프를 짚어 준다'
  ),
  slide('## 다음 분기 계획\n\n1. 파일럿 확대\n2. 온보딩 자동화'),
  slide('# 감사합니다'),
];

const meta = {
  title: 'slides/SlidePresenterView',
  component: SlidePresenterView,
  parameters: {layout: 'fullscreen'},
  args: {slides: SLIDES, current: 0, elapsedMs: 154_000, timerRunning: true},
} satisfies Meta<typeof SlidePresenterView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithNotes: Story = {};

export const WithoutNotes: Story = {
  args: {current: 1},
};

export const LastSlide: Story = {
  args: {current: 2, timerRunning: false, elapsedMs: 3_725_000},
};
