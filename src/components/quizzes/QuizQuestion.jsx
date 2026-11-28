export function QuizQuestion({
  question,
  index,
  total,
  selectedOption,
  onSelect,
}) {
  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#64748B]">
        <span className="font-medium text-[#7C3AED]">
          Question {index + 1} of {total}
        </span>
        <span>Single choice</span>
      </div>

      <h3 className="text-base font-semibold text-[#1E293B] leading-snug">
        {question.question}
      </h3>

      <div className="space-y-2.5">
        {question.options.map((opt, optIdx) => {
          const isSelected = selectedOption === optIdx;
          return (
            <button
              key={optIdx}
              type="button"
              onClick={() => onSelect(optIdx)}
              className={`w-full text-left flex items-center gap-3 p-3.5 rounded-xl border text-sm transition-all cursor-pointer ${
                isSelected
                  ? 'border-[#7C3AED] bg-[#EDE9FE]/60 text-[#1E293B] font-medium'
                  : 'border-[#E2E8F0] bg-white hover:border-[#A78BFA] text-[#1E293B]'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 ${
                  isSelected
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {letters[optIdx]}
              </span>
              <span className="flex-1">{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
