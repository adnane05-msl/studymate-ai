export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants = {
    primary:
      'bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white hover:from-[#6D28D9] hover:to-[#5B21B6] shadow-sm',
    secondary:
      'bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE]',
    outline:
      'bg-white text-[#1E293B] border border-[#E2E8F0] hover:bg-[#F8FAFC]',
    ghost:
      'bg-transparent text-[#64748B] hover:text-[#1E293B] hover:bg-[#F1F5F9]',
    danger:
      'bg-[#EF4444] text-white hover:bg-[#DC2626] shadow-sm',
    cloud:
      'bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-sm',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
