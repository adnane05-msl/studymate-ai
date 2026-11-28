export function Logo({ size = 'md', showTagline = false }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} flex items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#A78BFA] text-white shadow-sm shrink-0`}
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-5 h-5" aria-hidden="true">
          <path
            d="M5 10.5C5 9.395 5.895 8.5 7 8.5H14C16.209 8.5 18 10.291 18 12.5V28.5C18 27.395 17.105 26.5 16 26.5H7C5.895 26.5 5 25.605 5 24.5V10.5Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M31 10.5C31 9.395 30.105 8.5 29 8.5H22C19.791 8.5 18 10.291 18 12.5V28.5C18 27.395 18.895 26.5 20 26.5H29C30.105 26.5 31 25.605 31 24.5V10.5Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M18 3L19.4 6.4L22.8 7.8L19.4 9.2L18 12.6L16.6 9.2L13.2 7.8L16.6 6.4L18 3Z"
            fill="#EDE9FE"
          />
        </svg>
      </div>
      <div className="leading-tight">
        <span className={`${textSize} font-semibold tracking-tight text-[#1E293B]`}>
          StudyMate <span className="text-[#7C3AED]">AI</span>
        </span>
        {showTagline && (
          <p className="text-xs text-[#64748B]">Learn locally, explore globally.</p>
        )}
      </div>
    </div>
  );
}
