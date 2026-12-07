import SlideDeck from '@/components/slides/SlideDeck';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideDeck',
  component: SlideDeck,
  parameters: {layout: 'fullscreen'},
} satisfies Meta<typeof SlideDeck>;

export default meta;
type Story = StoryObj<typeof meta>;

const DECK = `---
layout: cover
---

# 주간 업무보고

발표자: 홍길동 · 2026-06-18

---

## 이번 주 핵심 성과

- 지도 기반맵 렌더링 완료
- Wiki 발표 모드 추가
- 어노테이션 에디터 성능 개선

---

## 진행 지표

| 항목 | 목표 | 실적 |
| --- | --- | --- |
| 처리량 | 100 | 128 |
| 오류율 | < 1% | 0.4% |

---

## 다음 주 계획

1. PDF 자동 발행
2. 기간별 보고서 초안 생성
3. 회의록 연동`;

export const Default: Story = {
  args: {markdown: DECK},
};

export const Empty: Story = {
  args: {markdown: '구분선이 없는 단일 본문입니다.'},
};
