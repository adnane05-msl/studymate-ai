import { useState } from 'react';
import { RotateCw, Check, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button.jsx';

export function Flashcard({ card, onMarkKnown, onMarkReview }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="space-y-4">
      <div
        onClick={() => setFlipped((f) => !f)}
        className="min-h-[220px] bg-white border border-[#E2E8F0] hover:border-[#A78BFA] rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer shadow-sm transition-all select-none"
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7C3AED] mb-3">
          {flipped ? 'Answer' : 'Question — Click to flip'}
        </span>
        <p className="text-base font-medium text-[#1E293B] max-w-xl leading-relaxed">
          {flipped ? card.answer : card.question}
        </p>
        <span className="mt-5 inline-flex items-center gap-1.5 text-xs text-[#64748B]">
          <RotateCw className="w-3.5 h-3.5" /> Flip card
        </span>
      </div>

      <div className="flex items-center justify-center gap-3">
        <Button size="sm" variant="outline" onClick={() => { setFlipped(false); onMarkReview?.(); }}>
          <RefreshCw className="w-3.5 h-3.5 text-[#F59E0B]" /> Review Again
        </Button>
        <Button size="sm" variant="secondary" onClick={() => { setFlipped(false); onMarkKnown?.(); }}>
          <Check className="w-3.5 h-3.5 text-[#10B981]" /> I Know This
        </Button>
      </div>
    </div>
  );
}
