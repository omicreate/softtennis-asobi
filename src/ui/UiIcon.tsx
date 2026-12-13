/**
 * 画面で使う小さなアイコン（OS絵文字を使わず、ホークアイ先生とあそぼの丸み・線幅で統一する）。
 * すべて軽量インラインSVG（外部CDNなし・色継承対応）。
 */
import type { CSSProperties } from 'react'

export type UiIconName =
  | 'star'
  | 'shirt'
  | 'medal'
  | 'medal1'
  | 'medal2'
  | 'medal3'
  | 'target'
  | 'soundOn'
  | 'soundOff'
  | 'speakOn'
  | 'speakOff'
  | 'camera'
  | 'pause'
  | 'close'
  | 'rotate'
  | 'lock'
  | 'gift'
  | 'users'
  | 'install'
  | 'chat'
  | 'eye'
  | 'point'
  | 'check'

interface Props {
  name: UiIconName
  size?: number
  className?: string
  style?: CSSProperties
}

export function UiIcon({ name, size = 20, className, style }: Props) {
  const cls = className ? `ui-icon ${className}` : 'ui-icon'
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: cls,
    style,
    'aria-hidden': true as const,
  }

  switch (name) {
    case 'star':
      return (
        <svg {...common} strokeWidth={2}>
          <path
            d="M12 2.8l2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.1 6.4 20.1l1.1-6.3-4.6-4.4 6.3-.9L12 2.8z"
            fill="#ffd447"
            stroke="#154d36"
          />
        </svg>
      )
    case 'shirt':
      return (
        <svg {...common}>
          <path d="M8.5 4.5L5 7l-2.2 4 3.2 1.8V19.5h12V12.8L21.2 11 19 7l-3.5-2.5a3.5 3.5 0 0 1-7 0z" fill="#d8f04a" stroke="#154d36" />
        </svg>
      )
    case 'medal':
    case 'medal1':
    case 'medal2':
    case 'medal3': {
      const fill = name === 'medal3' ? '#ffd447' : name === 'medal2' ? '#dce6ec' : name === 'medal1' ? '#e59a5c' : '#ffd447'
      const ribbon = name === 'medal3' ? '#e4262c' : name === 'medal2' ? '#3d9be9' : name === 'medal1' ? '#1f8a5b' : '#ff8a3d'
      return (
        <svg {...common} strokeWidth={2}>
          <path d="M8 3h8l-2 6h-4L8 3z" fill={ribbon} stroke="#154d36" />
          <circle cx="12" cy="15" r="6" fill={fill} stroke="#154d36" />
          <circle cx="12" cy="15" r="2.2" fill="#ffffff" stroke="none" opacity="0.65" />
        </svg>
      )
    }
    case 'target':
      return (
        <svg {...common} strokeWidth={2}>
          <circle cx="12" cy="12" r="8.5" fill="#fff3d9" stroke="#154d36" />
          <circle cx="12" cy="12" r="5" fill="#ff8a3d" stroke="#154d36" />
          <circle cx="12" cy="12" r="2" fill="#d8f04a" stroke="none" />
        </svg>
      )
    case 'soundOn':
      return (
        <svg {...common}>
          <path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5z" fill="#1f8a5b" stroke="#154d36" />
          <path d="M16.5 9a4.5 4.5 0 0 1 0 6" stroke="#154d36" />
          <path d="M19 6.5a8 8 0 0 1 0 11" stroke="#154d36" />
        </svg>
      )
    case 'soundOff':
      return (
        <svg {...common}>
          <path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5z" fill="#d5ddd9" stroke="#4f6a5f" />
          <path d="M16.5 9.5l4.5 5M21 9.5l-4.5 5" stroke="#4f6a5f" />
        </svg>
      )
    case 'speakOn':
      return (
        <svg {...common}>
          <path d="M4.5 6.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10l-3.5 3v-3H6.5a2 2 0 0 1-2-2v-7z" fill="#d8f04a" stroke="#154d36" />
          <path d="M19.5 8.5a4 4 0 0 1 0 5" stroke="#154d36" />
        </svg>
      )
    case 'speakOff':
      return (
        <svg {...common}>
          <path d="M4.5 6.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10l-3.5 3v-3H6.5a2 2 0 0 1-2-2v-7z" fill="#e6ece9" stroke="#4f6a5f" />
          <path d="M9 8.5l4 4M13 8.5l-4 4" stroke="#4f6a5f" />
        </svg>
      )
    case 'camera':
      return (
        <svg {...common}>
          <path d="M4 8.5a2 2 0 0 1 2-2h2.2l1.4-2h4.8l1.4 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9z" fill="#fff3d9" stroke="#154d36" />
          <circle cx="12" cy="13" r="3.2" fill="#3d9be9" stroke="#154d36" />
        </svg>
      )
    case 'pause':
      return (
        <svg {...common}>
          <rect x="6.5" y="5" width="4" height="14" rx="1.6" fill="currentColor" stroke="none" />
          <rect x="13.5" y="5" width="4" height="14" rx="1.6" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'close':
      return (
        <svg {...common} strokeWidth={2.8}>
          <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
        </svg>
      )
    case 'rotate':
      return (
        <svg {...common}>
          <path d="M19 8a7.5 7.5 0 0 0-13.2-1.5" />
          <path d="M5 4v4.5h4.5" />
          <path d="M5 16a7.5 7.5 0 0 0 13.2 1.5" />
          <path d="M19 20v-4.5h-4.5" />
        </svg>
      )
    case 'lock':
      return (
        <svg {...common}>
          <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill="#e6ece9" stroke="#4f6a5f" />
          <path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" stroke="#4f6a5f" />
        </svg>
      )
    case 'gift':
      return (
        <svg {...common}>
          <rect x="4" y="9" width="16" height="11" rx="2" fill="#ff8a3d" stroke="#154d36" />
          <path d="M3 9h18v3H3z" fill="#ffd447" stroke="#154d36" />
          <path d="M12 9v11" stroke="#154d36" />
          <path d="M12 9c-1.8-3.5-5.5-3.2-5-1 .4 1.6 3.2 1 5 1zm0 0c1.8-3.5 5.5-3.2 5-1-.4 1.6-3.2 1-5 1z" fill="#d8f04a" stroke="#154d36" />
        </svg>
      )
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9" cy="8.5" r="3" fill="#ff8a3d" stroke="#154d36" />
          <path d="M3.5 18.5a5.5 5.5 0 0 1 11 0" fill="#ff8a3d" stroke="#154d36" />
          <circle cx="16.5" cy="9.5" r="2.4" fill="#3d9be9" stroke="#154d36" />
          <path d="M14.5 18.5h6a4.2 4.2 0 0 0-4.2-4.2" stroke="#154d36" />
        </svg>
      )
    case 'install':
      return (
        <svg {...common}>
          <rect x="6.5" y="3" width="11" height="18" rx="2.4" fill="#fff3d9" stroke="#154d36" />
          <path d="M12 7.5v6m0 0l-2.5-2.5m2.5 2.5l2.5-2.5" stroke="#1f8a5b" />
        </svg>
      )
    case 'chat':
      return (
        <svg {...common}>
          <path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-3.8 3v-3H6.5a2 2 0 0 1-2-2v-8z" fill="#fff3d9" stroke="#154d36" />
          <circle cx="9" cy="10.5" r="1" fill="#154d36" stroke="none" />
          <circle cx="12" cy="10.5" r="1" fill="#154d36" stroke="none" />
          <circle cx="15" cy="10.5" r="1" fill="#154d36" stroke="none" />
        </svg>
      )
    case 'eye':
      return (
        <svg {...common}>
          <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" fill="#fff3d9" stroke="#154d36" />
          <circle cx="12" cy="12" r="2.6" fill="#1f8a5b" stroke="#154d36" />
        </svg>
      )
    case 'point':
      return (
        <svg {...common}>
          <path d="M5 12h12.5m0 0l-4.5-4.5m4.5 4.5l-4.5 4.5" strokeWidth={2.8} />
        </svg>
      )
    case 'check':
      return (
        <svg {...common} strokeWidth={3}>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )
  }
}

export function medalIconName(medal: number): UiIconName {
  if (medal === 3) return 'medal3'
  if (medal === 2) return 'medal2'
  if (medal === 1) return 'medal1'
  return 'medal'
}
