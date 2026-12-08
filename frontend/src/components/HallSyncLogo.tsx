interface HallSyncLogoProps {
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function HallSyncLogo({
  variant = 'dark',
  showTagline = false,
  size = 'md',
}: HallSyncLogoProps) {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-3xl' : 'text-xl';
  const hallColor = variant === 'light' ? 'text-white' : 'text-[#122B4C]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Vector Emblem matching HallSync Logo */}
      <svg
        viewBox="0 0 64 56"
        className={`${iconSize} shrink-0`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Pitched Roof */}
        <path
          d="M32 4L12 17H52L32 4Z"
          stroke={variant === 'light' ? '#FFFFFF' : '#122B4C'}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Golden Archway Accent */}
        <path
          d="M17 19C22 14 42 14 47 19"
          stroke="#F3A712"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Left & Right Pillars */}
        <rect
          x="7"
          y="22"
          width="4"
          height="22"
          rx="1"
          fill={variant === 'light' ? '#FFFFFF' : '#122B4C'}
        />
        <rect
          x="13"
          y="22"
          width="3"
          height="22"
          rx="1"
          fill="#F3A712"
        />
        <rect
          x="48"
          y="22"
          width="3"
          height="22"
          rx="1"
          fill="#F3A712"
        />
        <rect
          x="53"
          y="22"
          width="4"
          height="22"
          rx="1"
          fill={variant === 'light' ? '#FFFFFF' : '#122B4C'}
        />
        {/* Base */}
        <path
          d="M4 46H60"
          stroke={variant === 'light' ? '#FFFFFF' : '#122B4C'}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Calendar inside Arch */}
        <rect
          x="21"
          y="23"
          width="22"
          height="19"
          rx="3"
          fill={variant === 'light' ? '#009D85' : '#122B4C'}
        />
        <path
          d="M27 20V25M37 20V25"
          stroke={variant === 'light' ? '#F3A712' : '#122B4C'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Checkmark on Calendar */}
        <path
          d="M27 33L30.5 36.5L37.5 29.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex flex-col leading-none">
        <div className={`font-extrabold tracking-tight ${textSize}`}>
          <span className={hallColor}>Hall</span>
          <span className="text-[#009D85]">Syn</span>
          <span className="relative text-[#009D85]">
            c
            <span className="absolute -top-0.5 right-0 w-2 h-1 rounded-full bg-[#F3A712]" />
          </span>
        </div>
        {showTagline && (
          <span
            className={`text-[9px] font-semibold tracking-[0.14em] uppercase mt-1 ${
              variant === 'light' ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Convention Center Booking Software
          </span>
        )}
      </div>
    </div>
  );
}
