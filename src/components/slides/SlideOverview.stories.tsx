import {fn} from 'storybook/test';

import SlideOverview from '@/components/slides/SlideOverview';
import type {SlideConfig, SlideSource} from '@/types/slides';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideOverview',
  component: SlideOverview,
  parameters: {layout: 'fullscreen'},
  args: {onSelect: fn(), onClose: fn()},
} satisfies Meta<typeof SlideOverview>;

export default meta;
type Story = StoryObj<typeof meta>;

function slide(config: Partial<SlideConfig>, content: string): SlideSource {
  return {config: {layout: 'default', raw: {}, ...config}, content};
}

const SLIDES: SlideSource[] = [
  slide({layout: 'cover'}, '# 주간 업무보고\n\n## 비전 플랫폼 팀'),
  slide({layout: 'default'}, '## 핵심 성과\n\n- 발표 모드\n- 지도 렌더'),
  slide({layout: 'section'}, '# 1. 배경'),
  slide({layout: 'quote'}, '> 단순함이 궁극의 정교함이다.'),
  slide({layout: 'center'}, '## 감사합니다'),
];

export const Default: Story = {
  args: {slides: SLIDES, current: 1},
};
