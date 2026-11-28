import { CheckCircle2, XCircle, RotateCcw, Trophy } from 'lucide-react';
import { Button } from '../common/Button.jsx';
import { Card } from '../common/Card.jsx';

export function QuizResults({ quiz, answers, onRetry }) {
  const total = quiz.questions.length;
  const correctCount = quiz.questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correctAnswer ? acc + 1 : acc),
    0
  );
  const wrongCount = total - correctCount;
  const pct = Math.round((correctCount / total) * 100);

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-r from-[#7C3AED]/10 via-[#EDE9FE]/60 to-white border-[#A78BFA]/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[#1E293B]">{quiz.title}</h3>
              <p className="text-sm text-[#64748B]">
                Final Score: <strong className="text-[#7C3AED]">{correctCount}/{total} ({pct}%)</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#D1FAE5] text-[#065F46]">
              {correctCount} Correct
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#FEE2E2] text-[#991B1B]">
              {wrongCount} Incorrect
            </span>
            <Button size="sm" onClick={onRetry}>
              <RotateCcw className="w-3.5 h-3.5" /> Retry Quiz
            </Button>
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-[#1E293B]">Review Answers</h4>
        {quiz.questions.map((q, idx) => {
          const userAns = answers[idx];
          const isCorrect = userAns === q.correctAnswer;
          return (
            <Card key={q.id || idx} padding="p-4" className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-[#1E293B]">
                  {idx + 1}. {q.question}
                </p>
                {isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-[#EF4444] shrink-0" />
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                <div
                  className={`p-2 rounded-lg border ${
                    isCorrect
                      ? 'bg-[#D1FAE5]/50 border-[#10B981]/30 text-[#065F46]'
                      : 'bg-[#FEF2F2] border-[#EF4444]/30 text-[#991B1B]'
                  }`}
                >
                  <span className="font-semibold">Your answer: </span>
                  {userAns !== undefined ? q.options[userAns] : 'Not answered'}
                </div>
                <div className="p-2 rounded-lg border bg-[#D1FAE5]/40 border-[#10B981]/30 text-[#065F46]">
                  <span className="font-semibold">Correct answer: </span>
                  {q.options[q.correctAnswer]}
                </div>
              </div>

              <p className="text-xs text-[#64748B] bg-[#F8FAFC] rounded-lg p-2.5">
                <strong className="text-[#1E293B]">Explanation:</strong> {q.explanation}
              </p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
