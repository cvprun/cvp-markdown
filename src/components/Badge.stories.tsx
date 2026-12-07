import Badge from '@/components/Badge';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'markdown/Badge',
  component: Badge,
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    label: 'build',
    message: 'passing',
    color: 'green',
  },
};

export const MessageOnly: Story = {
  args: {
    message: 'v1.0.0',
    color: 'blue',
  },
};

export const CustomHexColor: Story = {
  args: {
    label: 'coverage',
    message: '98%',
    color: '#8b5cf6',
  },
};
