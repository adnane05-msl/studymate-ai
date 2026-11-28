import { Cpu, Cloud } from 'lucide-react';

export function AIBadge({ mode, modelName = '', size = 'sm' }) {
  const isLocal = mode === 'local';
  const padding = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${padding} ${
        isLocal
          ? 'bg-[#D1FAE5] text-[#065F46] border border-[#10B981]/30'
          : 'bg-[#DBEAFE] text-[#1E40AF] border border-[#2563EB]/30'
      }`}
      title={modelName || (isLocal ? 'Gemini Nano (On-Device)' : 'Gemini Cloud')}
    >
      {isLocal ? (
        <Cpu className="w-3.5 h-3.5 text-[#10B981]" />
      ) : (
        <Cloud className="w-3.5 h-3.5 text-[#2563EB]" />
      )}
      <span>{isLocal ? 'Local AI' : 'Cloud AI'}</span>
    </span>
  );
}
