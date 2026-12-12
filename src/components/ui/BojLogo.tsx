import React, { useId } from 'react';

interface BojLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BojLogoProps['size']>, string> = {
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
  xl: 'w-14 h-14'
};

export const BojLogo: React.FC<BojLogoProps> = ({ size = 'md', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `boj-bg-${uid}`;
  const accentId = `boj-accent-${uid}`;
  const glowId = `boj-glow-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      aria-label="BOJ Board AI Logo"
      className={`${SIZE_CLASSES[size]} shrink-0 drop-shadow-sm select-none ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="52%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={accentId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#818cf8" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <radialGradient id={glowId} cx="25%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="512" height="512" rx="124" fill={`url(#${bgId})`} />
      <rect width="512" height="512" rx="124" fill={`url(#${glowId})`} />
      <rect
        x="8"
        y="8"
        width="496"
        height="496"
        rx="116"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="6"
      />

      {/* Collaborative Node Connector Motif */}
      <line
        x1="176"
        y1="146"
        x2="336"
        y2="146"
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="176" cy="146" r="15" fill="#fbbf24" stroke="#ffffff" strokeWidth="5" />
      <rect
        x="244"
        y="134"
        width="24"
        height="24"
        rx="5"
        transform="rotate(45 256 146)"
        fill="#ffffff"
      />
      <circle cx="336" cy="146" r="15" fill="#38bdf8" stroke="#ffffff" strokeWidth="5" />

      {/* Geometric BOJ Monogram */}
      <path
        fill="#ffffff"
        fillRule="evenodd"
        d="M 92 210 H 154 C 176 210 190 223 190 242 C 190 256 181 266 168 271 C 184 276 194 289 194 306 C 194 327 178 340 154 340 H 92 Z M 118 232 V 262 H 150 C 159 262 165 256 165 247 C 165 238 159 232 150 232 Z M 118 284 V 318 H 153 C 163 318 169 311 169 301 C 169 291 163 284 153 284 Z"
      />
      <rect
        x="222"
        y="223"
        width="78"
        height="104"
        rx="39"
        fill="none"
        stroke="#ffffff"
        strokeWidth="26"
      />
      <path
        d="M 404 223 L 404 295 A 31 32 0 0 1 342 295"
        fill="none"
        stroke="#ffffff"
        strokeWidth="26"
        strokeLinecap="round"
      />

      {/* Studio Accent Stroke */}
      <rect x="166" y="374" width="180" height="12" rx="6" fill={`url(#${accentId})`} />
    </svg>
  );
};
