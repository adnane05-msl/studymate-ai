import { useRef, useState } from 'react';
import { FileCheck2, Upload, Cloud, AlertTriangle, Lightbulb, BookOpen, CheckSquare } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout.jsx';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { AIBadge } from '../components/common/AIBadge.jsx';
import { MarkdownRenderer } from '../components/common/MarkdownRenderer.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { CloudConsentModal } from '../components/common/CloudConsentModal.jsx';
import { useToast } from '../components/common/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useAI } from '../contexts/AIContext.jsx';
import { extractDocumentContent } from '../utils/pdfExtractor.js';
import { buildExamSolverPrompt, CLOUD_AI_SYSTEM_PROMPT } from '../utils/promptBuilder.js';
import { generateCloudResponse } from '../services/cloudAIService.js';
import { storageService } from '../services/storageService.js';

const ACTIONS = [
  { id: 'solve_exam', label: 'Solve Entire Exam', icon: FileCheck2 },
  { id: 'solve_exercise', label: 'Solve Specific Exercise', icon: BookOpen },
  { id: 'hint', label: 'Give Me a Hint', icon: Lightbulb },
  { id: 'explain_method', label: 'Explain the Method', icon: BookOpen },
  { id: 'check_answer', label: 'Check My Answer', icon: CheckSquare },
];

export default function ExamSolver() {
  const { user } = useAuth();
  const { isOnline } = useAI();
  const { showToast } = useToast();
  const fileRef = useRef(null);

  const userId = user?.uid || 'local-guest';

  const [examText, setExamText] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');
  const [selectedAction, setSelectedAction] = useState('solve_exam');
  const [userAnswer, setUserAnswer] = useState('');
  const [solution, setSolution] = useState(null);
  const [isSolving, setIsSolving] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [cloudRetry, setCloudRetry] = useState(null);

  const handleImportExamFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const extracted = await extractDocumentContent(file);
      setExamText(extracted.extractedText);
      setSourceFileName(file.name);
      showToast(`Extracted "${file.name}" (${extracted.pageCount} page(s)) locally.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      e.target.value = '';
    }
  };

  const executeSolve = async (
    request = {
      examText,
      selectedAction,
      userAnswer,
      sourceFileName,
    }
  ) => {
    setIsSolving(true);
    setCloudRetry(null);
    try {
      const prompt = buildExamSolverPrompt({
        action: request.selectedAction,
        examText: request.examText.slice(0, 18000),
        userAnswer: request.userAnswer,
      });

      const res = await generateCloudResponse({
        prompt,
        systemPrompt: CLOUD_AI_SYSTEM_PROMPT,
        onRetry: setCloudRetry,
      });

      setSolution(res);
      await storageService.logActivity({
        userId,
        type: 'exam_solved',
        title: request.sourceFileName
          ? `Solved ${request.sourceFileName}`
          : 'Solved Exam Exercise',
        mode: 'cloud',
        details: request.selectedAction,
      });
    } catch (err) {
      if (err?.code === 'CLOUD_TEMPORARY_UNAVAILABLE') {
        showToast(err.message, 'error', 0, {
          label: 'Retry',
          onClick: () => executeSolve(request),
        });
      } else {
        showToast(err instanceof Error ? err.message : String(err), 'error');
      }
    } finally {
      setIsSolving(false);
      setCloudRetry(null);
    }
  };

  const handleRequestSolve = () => {
    if (!examText.trim()) {
      showToast('Please paste an exam statement or import a PDF/TXT file first.', 'error');
      return;
    }
    if (!isOnline) {
      showToast('Exam Solver requires Cloud AI, which is unavailable offline.', 'error');
      return;
    }
    // Always ask explicit consent before transmitting exam content to Cloud AI.
    setConsentOpen(true);
  };

  return (
    <MainLayout title="Exam Solver">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1E293B]">Exam or Exercise Input</h2>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                className="hidden"
                onChange={handleImportExamFile}
              />
              <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                <Upload className="w-3.5 h-3.5" /> Import PDF / TXT
              </Button>
            </div>

            {sourceFileName && (
              <p className="text-xs text-[#7C3AED] font-medium">
                Loaded locally from: {sourceFileName}
              </p>
            )}

            <textarea
              rows={9}
              value={examText}
              onChange={(e) => setExamText(e.target.value)}
              placeholder="Paste an exam problem or upload a past exam PDF/TXT..."
              className="w-full p-3 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />

            <div className="space-y-2">
              <span className="text-xs font-medium text-[#64748B]">Select Action</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACTIONS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedAction(id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border text-left cursor-pointer ${
                      selectedAction === id
                        ? 'bg-[#EDE9FE] text-[#7C3AED] border-[#A78BFA]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#1E293B]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {selectedAction === 'check_answer' && (
              <textarea
                rows={3}
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Write your proposed answer here for verification..."
                className="w-full p-3 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none"
              />
            )}

            <Button
              variant="cloud"
              className="w-full"
              onClick={handleRequestSolve}
              disabled={isSolving || !examText.trim()}
            >
              <Cloud className="w-4 h-4" /> Run with Cloud AI (Consent Required)
            </Button>
          </Card>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {isSolving ? (
            <Card>
              <Loader
                label={
                  cloudRetry
                    ? `Cloud AI retry ${cloudRetry.retryNumber}/${cloudRetry.maxRetries} in ${(cloudRetry.delayMs / 1000).toFixed(1)}s...`
                    : 'Solving step by step with Gemini Cloud...'
                }
              />
            </Card>
          ) : solution ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2">
                  <AIBadge mode="cloud" modelName={solution.modelName} />
                  <span className="text-xs text-[#64748B]">
                    Cloud AI — Advanced reasoning required ({(solution.durationMs / 1000).toFixed(2)}s)
                  </span>
                </div>
              </div>

              <MarkdownRenderer content={solution.text} />

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FEF3C7]/60 border border-[#F59E0B]/30 text-xs text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  AI responses may contain mathematical or reasoning errors. Always verify critical steps and prioritize learning over copying during graded work.
                </span>
              </div>
            </Card>
          ) : (
            <Card className="text-center py-16 space-y-2">
              <FileCheck2 className="w-10 h-10 text-[#A78BFA] mx-auto" />
              <h3 className="text-base font-semibold text-[#1E293B]">
                Structured 7-Step Exam Solutions
              </h3>
              <p className="text-sm text-[#64748B] max-w-md mx-auto">
                Import a past exam or paste an exercise on the left. Cloud AI will break down given data, formulas, step-by-step math (KaTeX), and pedagogical explanations after your explicit consent.
              </p>
            </Card>
          )}
        </div>
      </div>

      <CloudConsentModal
        isOpen={consentOpen}
        onClose={() => setConsentOpen(false)}
        onConfirm={() => {
          setConsentOpen(false);
          executeSolve();
        }}
        reason="Exam Solver uses Cloud AI for advanced multi-step reasoning. Confirm before sending your exam text to Gemini Cloud."
        documentNames={sourceFileName ? [sourceFileName] : ['Pasted Exam Text']}
        excerptCount={1}
      />
    </MainLayout>
  );
}
