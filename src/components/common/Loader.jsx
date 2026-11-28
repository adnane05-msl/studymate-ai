export function Loader({ label = 'Loading...' }) {
  return (
    <div className="flex items-center gap-2.5 text-sm text-[#64748B]">
      <span className="h-4 w-4 rounded-full border-2 border-[#EDE9FE] border-t-[#7C3AED] animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 animate-pulse space-y-3">
      <div className="h-4 bg-slate-200 rounded w-1/3" />
      <div className="h-3 bg-slate-100 rounded w-2/3" />
      <div className="h-3 bg-slate-100 rounded w-1/2" />
    </div>
  );
}
