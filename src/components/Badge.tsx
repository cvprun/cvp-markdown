const BADGE_COLORS: Record<string, string> = {
  blue: '#3b82f6',
  brightgreen: '#22c55e',
  cyan: '#06b6d4',
  gray: '#6b7280',
  green: '#16a34a',
  grey: '#6b7280',
  orange: '#f97316',
  pink: '#ec4899',
  purple: '#8b5cf6',
  red: '#dc2626',
  yellow: '#eab308',
};

function resolveBadgeColor(color: string): string {
  const normalized = color.trim().toLowerCase();
  if (/^#[0-9a-f]{3,8}$/.test(normalized)) {
    return normalized;
  }
  return BADGE_COLORS[normalized] ?? BADGE_COLORS.blue;
}

interface WikiBadgeProps {
  label?: string;
  message?: string;
  color?: string;
}

/** shields.io 스타일의 2단 상태 뱃지 — `:badge[label|message|color]` 렌더러 */
export default function Badge({
  label = '',
  message = '',
  color = 'blue',
}: WikiBadgeProps) {
  return (
    <span className="inline-flex items-stretch overflow-hidden rounded align-middle font-sans text-[11px] font-medium leading-none">
      {label !== '' && (
        <span className="bg-zinc-700 px-1.5 py-1 text-zinc-100">{label}</span>
      )}
      <span
        className="px-1.5 py-1 text-white"
        style={{backgroundColor: resolveBadgeColor(color)}}
      >
        {message}
      </span>
    </span>
  );
}
