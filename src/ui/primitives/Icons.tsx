import type React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number, className?: string): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className,
});

export const IconCrest: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 2.5L20 6.5V12.5C20 17.5 16.3 20.8 12 22C7.7 20.8 4 17.5 4 12.5V6.5L12 2.5Z" />
    <circle cx="12" cy="11.5" r="3.5" />
    <path d="M12 6.5V8M12 15V16.5M7 11.5H8.5M15.5 11.5H17" />
  </svg>
);

export const IconCompass: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" />
  </svg>
);

export const IconNotebook: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M9 3V21M12 8H16M12 12H16M12 16H15" />
  </svg>
);

export const IconPen: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M16.5 3.5L20.5 7.5L8 20H4V16L16.5 3.5Z" />
    <path d="M14 6L18 10" />
  </svg>
);

export const IconCalculator: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="5" y="2.5" width="14" height="19" rx="2" />
    <rect x="8" y="5.5" width="8" height="3.5" rx="0.5" />
    <path d="M8.5 12.5H9.5M12 12.5H13M15.5 12.5H16M8.5 15.5H9.5M12 15.5H13M15.5 15.5H16M8.5 18.5H12.5M15.5 18.5H16" />
  </svg>
);

export const IconCalculatorOff: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="5" y="2.5" width="14" height="19" rx="2" />
    <path d="M8 6H16M3 3L21 21" />
  </svg>
);

export const IconHintLamp: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M9 18H15M10 21H14" />
    <path d="M12 3C8.5 3 6 5.6 6 9C6 11.4 7.4 13.4 9 14.5V16H15V14.5C16.6 13.4 18 11.4 18 9C18 5.6 15.5 3 12 3Z" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 12.5L9.5 17L19 7" />
  </svg>
);

export const IconWarn: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3L21.5 19.5H2.5L12 3Z" />
    <path d="M12 9.5V13.5M12 16.5H12.01" />
  </svg>
);

export const IconStar: React.FC<{ size?: number; filled?: boolean; className?: string }> = ({
  size = 20,
  filled = false,
  className,
}) => (
  <svg {...base(size, className)} fill={filled ? 'currentColor' : 'none'}>
    <polygon points="12,3 14.9,8.9 21.4,9.8 16.7,14.4 17.8,20.9 12,17.8 6.2,20.9 7.3,14.4 2.6,9.8 9.1,8.9" />
  </svg>
);

export const IconCrown: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 18H21L19.5 7.5L15 12L12 6L9 12L4.5 7.5L3 18Z" />
  </svg>
);

export const IconShield: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3L19 6V12C19 16.4 15.9 19.6 12 21C8.1 19.6 5 16.4 5 12V6L12 3Z" />
  </svg>
);

export const IconBook: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 5.5C4 4.4 4.9 3.5 6 3.5H12V19.5H6C4.9 19.5 4 20.4 4 21.5V5.5Z" />
    <path d="M20 5.5C20 4.4 19.1 3.5 18 3.5H12V19.5H18C19.1 19.5 20 20.4 20 21.5V5.5Z" />
  </svg>
);

export const IconSettings: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3V5M12 19V21M4.2 7.5L5.9 8.5M18.1 15.5L19.8 16.5M4.2 16.5L5.9 15.5M18.1 8.5L19.8 7.5" />
  </svg>
);

export const IconUser: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20C5.8 16.5 8.6 15 12 15C15.4 15 18.2 16.5 19.5 20" />
  </svg>
);

export const IconPause: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

export const IconLock: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="5" y="11" width="14" height="9.5" rx="2" />
    <path d="M8 11V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V11" />
  </svg>
);

export const IconArrowLeft: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M19 12H5M11 6L5 12L11 18" />
  </svg>
);

export const IconArrowUp: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 19V5M6 11L12 5L18 11" />
  </svg>
);

export const IconArrowDown: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 5V19M6 13L12 19L18 13" />
  </svg>
);

export const IconDownload: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 4V15M7 10L12 15L17 10M4 19H20" />
  </svg>
);

export const IconUpload: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 15V4M7 9L12 4L17 9M4 19H20" />
  </svg>
);
