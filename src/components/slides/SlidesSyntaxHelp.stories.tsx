import SlidesSyntaxHelp from '@/components/slides/SlidesSyntaxHelp';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlidesSyntaxHelp',
  component: SlidesSyntaxHelp,
  parameters: {layout: 'centered'},
} satisfies Meta<typeof SlidesSyntaxHelp>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
