export function Card({ children, className = '', padding = 'p-5', ...props }) {
  return (
    <div
      className={`bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
