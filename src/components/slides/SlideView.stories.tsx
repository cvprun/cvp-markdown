import SlideView from '@/components/slides/SlideView';
import type {SlideConfig, SlideSource} from '@/types/slides';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideView',
  component: SlideView,
  parameters: {layout: 'centered'},
  decorators: [
    Story => (
      <div
        style={{width: 640, height: 360}}
        className="overflow-hidden rounded-lg border border-border shadow-lg"
      >
        {/* 960×540 캔버스를 카드 크기에 맞춰 축소 미리보기 */}
        <div
          style={{
            width: 960,
            height: 540,
            transform: 'scale(0.6667)',
            transformOrigin: 'top left',
          }}
        >
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof SlideView>;

export default meta;
type Story = StoryObj<typeof meta>;

function slide(config: Partial<SlideConfig>, content: string): SlideSource {
  return {config: {layout: 'default', raw: {}, ...config}, content};
}

export const Cover: Story = {
  args: {
    slide: slide(
      {layout: 'cover'},
      '# 주간 업무보고\n\n## 비전 플랫폼 팀\n\n발표자: 홍길동'
    ),
  },
};

export const Default: Story = {
  args: {
    slide: slide(
      {layout: 'default'},
      '## 이번 주 핵심 성과\n\n- 지도 기반맵 렌더링 완료\n- Wiki 발표 모드 추가\n- 어노테이션 에디터 성능 개선'
    ),
  },
};

export const Section: Story = {
  args: {slide: slide({layout: 'section'}, '# 1. 배경')},
};

export const TwoCols: Story = {
  args: {
    slide: slide(
      {layout: 'two-cols'},
      '### 기존\n\n- 문서용 렌더\n- 고정 크기 없음\n\n::right::\n\n### 개선\n\n- 16:9 캔버스\n- 레이아웃 9종'
    ),
  },
};

export const Quote: Story = {
  args: {
    slide: slide(
      {layout: 'quote'},
      '> 좋은 디자인은 최소한의 디자인이다.\n\n— 디터 람스'
    ),
  },
};

export const Center: Story = {
  args: {slide: slide({layout: 'center'}, '## 감사합니다\n\n질문을 환영합니다')},
};
