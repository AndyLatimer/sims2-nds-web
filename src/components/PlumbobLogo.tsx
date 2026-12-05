interface PlumbobLogoProps {
  size?: number;
}

export function PlumbobLogo({ size = 28 }: PlumbobLogoProps) {
  const height = Math.round(size * 1.45);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 64 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        filter: 'drop-shadow(0 0 10px rgba(34, 197, 94, 0.45))',
        flexShrink: 0,
      }}
      aria-hidden="true"
    >
      <polygon points="32,3 60,48 32,93 4,48" fill="#16A34A" />
      <polygon points="32,3 60,48 32,48" fill="#4ADE80" opacity="0.85" />
      <polygon points="32,3 4,48 32,48" fill="#22C55E" opacity="0.95" />
      <polygon points="32,93 60,48 32,48" fill="#15803D" opacity="0.95" />
      <polygon points="32,3 44,48 32,93 20,48" fill="#86EFAC" opacity="0.32" />
      <polygon
        points="32,3 60,48 32,93 4,48"
        stroke="#BBF7D0"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
