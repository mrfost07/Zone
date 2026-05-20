interface LogoProps {
  size?: number;
  title?: string;
}

/**
 * Brand mark — a 16x16 pixel-art "Z" inside a square frame.
 * Rendered as inline SVG so it inherits color and stays crisp at any DPR.
 */
export function Logo({ size = 20, title = 'Zone' }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      role="img"
      aria-label={title}
      className="pixel-art"
    >
      <rect x="0" y="0" width="16" height="16" rx="2" fill="currentColor" opacity="0.08" />
      <rect x="1" y="1" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1" />
      {/* Z glyph in 8x8 grid, centered */}
      <g fill="currentColor">
        <rect x="4" y="4" width="8" height="1" />
        <rect x="10" y="5" width="2" height="1" />
        <rect x="9" y="6" width="2" height="1" />
        <rect x="8" y="7" width="2" height="1" />
        <rect x="7" y="8" width="2" height="1" />
        <rect x="6" y="9" width="2" height="1" />
        <rect x="5" y="10" width="2" height="1" />
        <rect x="4" y="11" width="8" height="1" />
      </g>
    </svg>
  );
}
