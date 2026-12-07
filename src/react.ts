/**
 * `@cvprun/markdown/react`: 읽기 전용 렌더러. 컴파일된 CSS(`@cvprun/markdown/style.css`)와 문구 묶음
 * (`markdownI18n`)을 함께 등록한다(docs/guides/api.md).
 */
export {default as MarkdownView} from '@/components/MarkdownView';
export type {
  MarkdownViewProps,
  WikiBlockRenderer,
  WikiDirectiveRenderer,
} from '@/components/MarkdownView';
export {default as CodeBlock} from '@/components/CodeBlock';
export type {CodeBlockProps} from '@/components/CodeBlock';
export {default as DiagramView} from '@/components/DiagramView';
export type {DiagramViewProps} from '@/components/DiagramView';
export {default as MathView} from '@/components/MathView';
export type {MathViewProps} from '@/components/MathView';
export {default as Badge} from '@/components/Badge';
export type {BadgeProps} from '@/components/Badge';
export {markdownI18n} from '@/i18n/resources';
