import SlideInkKeepDialog from '@/components/slides/SlideInkKeepDialog';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideInkKeepDialog',
  component: SlideInkKeepDialog,
  parameters: {layout: 'centered'},
} satisfies Meta<typeof SlideInkKeepDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Asking: Story = {
  args: {open: true},
};

export const Saving: Story = {
  args: {open: true, saving: true},
};

export const Failed: Story = {
  args: {open: true, error: '잉크를 저장하지 못했습니다.'},
};
