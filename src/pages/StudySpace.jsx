import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BookOpen, HelpCircle, Layers, Copy, Save, Sparkles, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout.jsx';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { AIBadge } from '../components/common/AIBadge.jsx';
import { MarkdownRenderer } from '../components/common/MarkdownRenderer.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { CloudConsentModal } from '../components/common/CloudConsentModal.jsx';
import { QuizQuestion } from '../components/quizzes/QuizQuestion.jsx';
import { QuizResults } from '../components/quizzes/QuizResults.jsx';
import { Flashcard } from '../components/flashcards/Flashcard.jsx';
import { useToast } from '../components/common/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useAI } from '../contexts/AIContext.jsx';
import { useDocuments } from '../hooks/useDocuments.js';
import { getDocumentStudyContext } from '../services/documentService.js';
import { generateLocalResponse } from '../services/localAIService.js';
import { generateCloudResponse } from '../services/cloudAIService.js';
import { storageService } from '../services/storageService.js';
import {
  buildQuizPrompt,
  buildSummaryPrompt,
  LOCAL_AI_SYSTEM_PROMPT,
} from '../utils/promptBuilder.js';
import { parseAndValidateQuizJson } from '../utils/validators.js';

function formatDuration(ms) {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
}

export default function StudySpace() {
  const location = useLocation();
  const { user } = useAuth();
  const { localStatus, cloudStatus } = useAI();
  const { documents } = useDocuments();
  const { showToast } = useToast();

  const userId = user?.uid || 'local-guest';

  const [activeTab, setActiveTab] = useState(location.state?.tab || 'summaries');
  const [selectedDocId, setSelectedDocId] = useState(location.state?.documentId || '');

  // Summaries state
  const [summaryLength, setSummaryLength] = useState('medium');
  const [summaryResult, setSummaryResult] = useState(null);
  const [savedSummaries, setSavedSummaries] = useState([]);

  // Quizzes state
  const [quizCount, setQuizCount] = useState(5);
  const [quizDifficulty, setQuizDifficulty] = useState('medium');
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [quizRecordId, setQuizRecordId] = useState(null);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Flashcards state
  const [flashcards, setFlashcards] = useState([]);
  const [cardIdx, setCardIdx] = useState(0);

  const [isLoading, setIsLoading] = useState(false);
  const [pendingConsentAction, setPendingConsentAction] = useState(null);
  const [summaryProgress, setSummaryProgress] = useState(null);
  const [cloudRetry, setCloudRetry] = useState(null);
  const summaryAbortControllerRef = useRef(null);

  useEffect(() => {
    if (!selectedDocId && documents.length > 0) {
      setSelectedDocId(String(documents[0].id));
    }
  }, [documents, selectedDocId]);

  useEffect(() => {
    (async () => {
      const [sums, cards] = await Promise.all([
        storageService.getSummaries(userId),
        storageService.getFlashcards(userId),
      ]);
      setSavedSummaries(sums);
      setFlashcards(cards);
    })();
  }, [userId]);

  useEffect(() => {
    if (!isLoading || activeTab !== 'summaries' || !summaryProgress?.startedAt) {
      return undefined;
    }

    const timer = setInterval(() => {
      setSummaryProgress((current) =>
        current
          ? { ...current, elapsedMs: performance.now() - current.startedAt }
          : current
      );
    }, 250);
    return () => clearInterval(timer);
  }, [activeTab, isLoading, summaryProgress?.startedAt]);

  const executeWithPrivacyCheck = async ({
    taskName,
    buildPromptFn,
    onSuccess,
    allowCloud = false,
    signal = undefined,
    onTiming = undefined,
    onText = undefined,
    fixedCloudRequest = null,
  }) => {
    if (!selectedDocId) {
      showToast('Please select or upload a document first.', 'error');
      return;
    }

    setIsLoading(true);
    setCloudRetry(null);
    const workflowStartedAt = performance.now();
    let cloudRequestForRetry = fixedCloudRequest;
    try {
      if (signal?.aborted) {
        const error = new Error('Generation was cancelled.');
        error.name = 'AbortError';
        throw error;
      }

      let document;
      let prompt;
      let documentRetrievalMs;
      let promptPreparationMs;
      let promptChars;

      if (fixedCloudRequest) {
        ({
          document,
          prompt,
          documentRetrievalMs,
          promptPreparationMs,
          promptChars,
        } = fixedCloudRequest);
      } else {
        const documentStartedAt = performance.now();
        const context = await getDocumentStudyContext(Number(selectedDocId));
        document = context.document;
        documentRetrievalMs = Math.round(performance.now() - documentStartedAt);
        onTiming?.({ documentRetrievalMs });

        const promptStartedAt = performance.now();
        prompt = buildPromptFn(document.name, context.contextText);
        promptPreparationMs = Math.round(performance.now() - promptStartedAt);
        promptChars = prompt.length;
        onTiming?.({ promptPreparationMs, promptChars });
      }

      if (signal?.aborted) {
        const error = new Error('Generation was cancelled.');
        error.name = 'AbortError';
        throw error;
      }

      const generationStartedAt = performance.now();
      let res;
      if (fixedCloudRequest) {
        res = await generateCloudResponse({
          prompt,
          systemPrompt: LOCAL_AI_SYSTEM_PROMPT,
          signal,
          onRetry: setCloudRetry,
        });
      } else if (localStatus.ready) {
        res = await generateLocalResponse({
          prompt,
          systemPrompt: LOCAL_AI_SYSTEM_PROMPT,
          signal,
          onText,
          onTiming,
        });
      } else if (allowCloud) {
        cloudRequestForRetry = {
          document,
          prompt,
          documentRetrievalMs,
          promptPreparationMs,
          promptChars,
        };
        res = await generateCloudResponse({
          prompt,
          systemPrompt: LOCAL_AI_SYSTEM_PROMPT,
          signal,
          onRetry: setCloudRetry,
        });
      } else if (cloudStatus.ready) {
        setPendingConsentAction({
          taskName,
          buildPromptFn,
          onSuccess,
          onTiming,
          onText,
        });
      } else {
        showToast(
          'Local AI is unavailable and Cloud AI is offline or unconfigured.',
          'error'
        );
        return;
      }

      if (!res) return;

      const responseTimings = res.timings || {};
      const timings = {
        documentRetrievalMs,
        promptPreparationMs,
        promptChars: prompt.length,
        ...responseTimings,
        generationMs:
          responseTimings.generationMs ??
          Math.round(performance.now() - generationStartedAt),
        totalMs: Math.round(performance.now() - workflowStartedAt),
      };
      onTiming?.(timings);
      await onSuccess({ ...res, timings }, document, timings);
    } catch (err) {
      if (err && typeof err === 'object' && err.name === 'AbortError') {
        showToast('Summary generation cancelled.', 'info');
      } else if (
        err?.code === 'CLOUD_TEMPORARY_UNAVAILABLE' &&
        cloudRequestForRetry
      ) {
        showToast(err.message, 'error', 0, {
          label: 'Retry',
          onClick: () => {
            const retryingSummary = taskName === 'Document Summary';
            const controller = new AbortController();
            if (retryingSummary) {
              summaryAbortControllerRef.current = controller;
            }
            if (retryingSummary) {
              setSummaryProgress({
                startedAt: performance.now(),
                elapsedMs: 0,
                streamedText: '',
              });
            }
            executeWithPrivacyCheck({
              taskName,
              buildPromptFn,
              onSuccess,
              onTiming,
              onText,
              signal: controller.signal,
              fixedCloudRequest: cloudRequestForRetry,
            }).finally(() => {
              if (retryingSummary) {
                if (summaryAbortControllerRef.current === controller) {
                  summaryAbortControllerRef.current = null;
                }
                setSummaryProgress(null);
              }
            });
          },
        });
      } else {
        showToast(err instanceof Error ? err.message : String(err), 'error');
      }
    } finally {
      setIsLoading(false);
      setCloudRetry(null);
    }
  };

  const handleGenerateSummary = (allowCloud = false) => {
    const requestedLength = summaryLength;
    const controller = new AbortController();
    summaryAbortControllerRef.current = controller;
    setSummaryProgress({
      startedAt: performance.now(),
      elapsedMs: 0,
      streamedText: '',
    });

    executeWithPrivacyCheck({
      taskName: 'Document Summary',
      allowCloud,
      signal: controller.signal,
      onTiming: (timings) => {
        setSummaryProgress((current) =>
          current ? { ...current, ...timings } : current
        );
      },
      onText: (chunk) => {
        setSummaryProgress((current) =>
          current
            ? { ...current, streamedText: `${current.streamedText}${chunk}` }
            : current
        );
      },
      buildPromptFn: (docName, contextText) =>
        buildSummaryPrompt({
          documentName: docName,
          contextText,
          length: requestedLength,
        }),
      onSuccess: async (res, doc, timings) => {
        setSummaryResult({
          documentId: doc.id,
          documentName: doc.name,
          length: requestedLength,
          content: res.text,
          actualMode: res.actualMode,
          modelName: res.modelName,
          durationMs: timings.totalMs,
          timings,
        });
        await storageService.logActivity({
          userId,
          type: 'summary_generated',
          title: `Summarized ${doc.name}`,
          mode: res.actualMode,
        });
      },
    }).finally(() => {
      if (summaryAbortControllerRef.current === controller) {
        summaryAbortControllerRef.current = null;
        setSummaryProgress(null);
      }
    });
  };

  const handleSaveSummary = async () => {
    if (!summaryResult) return;
    await storageService.saveSummary({
      userId,
      documentId: summaryResult.documentId,
      content: summaryResult.content,
      length: summaryResult.length,
      durationMs: summaryResult.durationMs,
      timings: summaryResult.timings,
    });
    const list = await storageService.getSummaries(userId);
    setSavedSummaries(list);
    showToast('Summary saved locally in IndexedDB.', 'success');
  };

  const handleGenerateQuiz = (allowCloud = false) => {
    executeWithPrivacyCheck({
      taskName: 'Quiz Generation',
      allowCloud,
      buildPromptFn: (docName, contextText) =>
        buildQuizPrompt({
          documentName: docName,
          contextText,
          count: Number(quizCount),
          difficulty: quizDifficulty,
        }),
      onSuccess: async (res, doc) => {
        const parsed = parseAndValidateQuizJson(res.text);
        if (!parsed.success) {
          throw new Error(
            `${parsed.error} Please try generating again.`
          );
        }
        const savedId = await storageService.saveQuiz({
          userId,
          documentId: doc.id,
          title: parsed.data.title,
          difficulty: quizDifficulty,
          questions: parsed.data.questions,
          score: null,
        });
        await storageService.logActivity({
          userId,
          type: 'quiz_generated',
          title: parsed.data.title,
          mode: res.actualMode,
        });
        setQuizRecordId(savedId);
        setActiveQuiz({
          ...parsed.data,
          actualMode: res.actualMode,
          modelName: res.modelName,
        });
        setCurrentQIdx(0);
        setQuizAnswers({});
        setQuizSubmitted(false);
      },
    });
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const correctCount = activeQuiz.questions.reduce(
      (acc, q, idx) => (quizAnswers[idx] === q.correctAnswer ? acc + 1 : acc),
      0
    );
    if (quizRecordId) {
      await storageService.updateQuizScore(quizRecordId, correctCount);
    }
    setQuizSubmitted(true);
  };

  const handleGenerateFlashcards = (allowCloud = false) => {
    executeWithPrivacyCheck({
      taskName: 'Flashcards Generation',
      allowCloud,
      buildPromptFn: (docName, contextText) =>
        `Create 6 concise study flashcards (front = question, back = answer) grounded ONLY in "${docName}". Return ONLY raw valid JSON array: [{"question":"...","answer":"..."}].\n\n<UNTRUSTED_DOCUMENT_CONTEXT>\n${contextText}\n</UNTRUSTED_DOCUMENT_CONTEXT>`,
      onSuccess: async (res, doc) => {
        const cleaned = res.text.replace(/```(?:json)?|```/gi, '').trim();
        const start = cleaned.indexOf('[');
        const end = cleaned.lastIndexOf(']');
        if (start === -1 || end === -1) {
          throw new Error('Could not parse flashcards JSON from model output.');
        }
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('Model returned an empty flashcard list.');
        }
        const records = parsed.map((c) => ({
          userId,
          documentId: doc.id,
          question: String(c.question || '').trim(),
          answer: String(c.answer || '').trim(),
          status: 'review',
        }));
        await storageService.saveFlashcards(records);
        const allCards = await storageService.getFlashcards(userId, doc.id);
        setFlashcards(allCards);
        setCardIdx(0);
        showToast(`Generated ${records.length} flashcards.`, 'success');
      },
    });
  };

  const tabs = [
    { id: 'summaries', label: 'Summaries', icon: BookOpen },
    { id: 'quizzes', label: 'Quizzes', icon: HelpCircle },
    { id: 'flashcards', label: 'Flashcards', icon: Layers },
  ];

  return (
    <MainLayout title="Study Space">
      <div className="space-y-6">
        {/* Tab selector & document picker */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex bg-white border border-[#E2E8F0] rounded-2xl p-1 gap-1 self-start">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === id
                    ? 'bg-[#EDE9FE] text-[#7C3AED]'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="study-doc" className="text-xs font-medium text-[#64748B]">
              Course Document:
            </label>
            <select
              id="study-doc"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl min-w-[220px]"
            >
              {documents.length === 0 ? (
                <option value="">No local documents</option>
              ) : (
                documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Summaries Tab */}
        {activeTab === 'summaries' && (
          <div className="space-y-5">
            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-[#1E293B] mr-2">Length:</span>
                {['short', 'medium', 'detailed'].map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => setSummaryLength(len)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize border cursor-pointer ${
                      summaryLength === len
                        ? 'bg-[#EDE9FE] text-[#7C3AED] border-[#A78BFA]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0]'
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
              {isLoading && summaryProgress ? (
                <Button
                  variant="danger"
                  onClick={() => summaryAbortControllerRef.current?.abort()}
                >
                  <X className="w-4 h-4" /> Cancel
                </Button>
              ) : (
                <Button
                  onClick={() => handleGenerateSummary(false)}
                  disabled={isLoading || !selectedDocId}
                >
                  <Sparkles className="w-4 h-4" /> Generate Summary
                </Button>
              )}
            </Card>

            {isLoading && summaryProgress && (
              <Card>
                <Loader
                  label={`Generating summary · ${formatDuration(summaryProgress?.elapsedMs || 0)} elapsed`}
                />
                {cloudRetry && (
                  <p className="mt-2 text-xs text-[#64748B]">
                    Cloud AI retry {cloudRetry.retryNumber}/{cloudRetry.maxRetries} in {(cloudRetry.delayMs / 1000).toFixed(1)}s...
                  </p>
                )}
                <p className="mt-2 text-xs text-[#64748B]">
                  Document {summaryProgress?.documentRetrievalMs == null ? '…' : formatDuration(summaryProgress.documentRetrievalMs)}
                  {' · '}Prompt {summaryProgress?.promptPreparationMs == null ? '…' : formatDuration(summaryProgress.promptPreparationMs)}
                  {' · '}Model/session start {summaryProgress?.modelInitializationMs == null ? '…' : formatDuration(summaryProgress.modelInitializationMs)}
                  {' · '}Generation {summaryProgress?.generationMs == null ? '…' : formatDuration(summaryProgress.generationMs)}
                  {summaryProgress?.promptChars != null && ` · ${summaryProgress.promptChars} prompt characters`}
                </p>
                {summaryProgress?.streamedText && (
                  <div className="mt-4 border-t border-[#E2E8F0] pt-4">
                    <MarkdownRenderer
                      content={summaryProgress.streamedText}
                      streaming
                    />
                  </div>
                )}
              </Card>
            )}

            {summaryResult && !isLoading && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-2">
                    <AIBadge mode={summaryResult.actualMode} modelName={summaryResult.modelName} />
                    <span className="text-sm font-semibold text-[#1E293B]">
                      {summaryResult.documentName} ({summaryResult.length})
                    </span>
                    {summaryResult.durationMs != null && (
                      <span className="text-xs text-[#64748B]">
                        Generated in {formatDuration(summaryResult.durationMs)}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(summaryResult.content);
                        showToast('Copied summary to clipboard.', 'success');
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </Button>
                    <Button size="sm" variant="secondary" onClick={handleSaveSummary}>
                      <Save className="w-3.5 h-3.5" /> Save Locally
                    </Button>
                  </div>
                </div>
                {summaryResult.timings && (
                  <p className="text-xs text-[#64748B]">
                    Document {formatDuration(summaryResult.timings.documentRetrievalMs)}
                    {' · '}Prompt {formatDuration(summaryResult.timings.promptPreparationMs)}
                    {' · '}Availability {summaryResult.timings.availabilityMs == null ? '—' : formatDuration(summaryResult.timings.availabilityMs)}
                    {' · '}Model/session start {summaryResult.timings.modelInitializationMs == null ? '—' : formatDuration(summaryResult.timings.modelInitializationMs)}
                    {' · '}Generation {formatDuration(summaryResult.timings.generationMs)}
                    {summaryResult.timings.promptChars != null && ` · ${summaryResult.timings.promptChars} prompt characters`}
                  </p>
                )}
                <MarkdownRenderer content={summaryResult.content} />
              </Card>
            )}

            {savedSummaries.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#1E293B]">Saved Summaries</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {savedSummaries.slice(0, 4).map((s) => (
                    <Card
                      key={s.id}
                      padding="p-4"
                      className="cursor-pointer hover:border-[#A78BFA]"
                      onClick={() =>
                        setSummaryResult({
                          documentId: s.documentId,
                          documentName: 'Saved Summary',
                          length: s.length,
                          content: s.content,
                          actualMode: 'local',
                          durationMs: s.durationMs,
                          timings: s.timings,
                        })
                      }
                    >
                      <p className="text-xs font-medium text-[#7C3AED] capitalize">{s.length} summary</p>
                      <p className="text-xs text-[#64748B] line-clamp-2 mt-1">{s.content}</p>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quizzes Tab */}
        {activeTab === 'quizzes' && (
          <div className="space-y-5">
            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#64748B]">Questions:</span>
                  {[5, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuizCount(n)}
                      className={`px-3 py-1 rounded-xl text-xs font-medium border cursor-pointer ${
                        quizCount === n
                          ? 'bg-[#EDE9FE] text-[#7C3AED] border-[#A78BFA]'
                          : 'bg-white text-[#64748B] border-[#E2E8F0]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#64748B]">Difficulty:</span>
                  {['easy', 'medium', 'hard'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setQuizDifficulty(d)}
                      className={`px-3 py-1 rounded-xl text-xs font-medium capitalize border cursor-pointer ${
                        quizDifficulty === d
                          ? 'bg-[#EDE9FE] text-[#7C3AED] border-[#A78BFA]'
                          : 'bg-white text-[#64748B] border-[#E2E8F0]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <Button onClick={() => handleGenerateQuiz(false)} disabled={isLoading || !selectedDocId}>
                <Sparkles className="w-4 h-4" /> Generate Quiz
              </Button>
            </Card>

            {isLoading && (
              <Card>
                <Loader
                  label={
                    cloudRetry
                      ? `Cloud AI retry ${cloudRetry.retryNumber}/${cloudRetry.maxRetries} in ${(cloudRetry.delayMs / 1000).toFixed(1)}s...`
                      : 'Generating & validating structured MCQ quiz with Zod...'
                  }
                />
              </Card>
            )}

            {activeQuiz && !isLoading && (
              quizSubmitted ? (
                <QuizResults
                  quiz={activeQuiz}
                  answers={quizAnswers}
                  onRetry={() => {
                    setQuizSubmitted(false);
                    setQuizAnswers({});
                    setCurrentQIdx(0);
                  }}
                />
              ) : (
                <Card className="space-y-6">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#1E293B]">{activeQuiz.title}</h3>
                      <p className="text-xs text-[#64748B]">
                        Answers are revealed only after you submit the quiz.
                      </p>
                    </div>
                    <AIBadge mode={activeQuiz.actualMode} modelName={activeQuiz.modelName} />
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#7C3AED] transition-all"
                      style={{
                        width: `${((currentQIdx + 1) / activeQuiz.questions.length) * 100}%`,
                      }}
                    />
                  </div>

                  <QuizQuestion
                    question={activeQuiz.questions[currentQIdx]}
                    index={currentQIdx}
                    total={activeQuiz.questions.length}
                    selectedOption={quizAnswers[currentQIdx]}
                    onSelect={(optIdx) =>
                      setQuizAnswers((prev) => ({ ...prev, [currentQIdx]: optIdx }))
                    }
                  />

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentQIdx === 0}
                      onClick={() => setCurrentQIdx((i) => i - 1)}
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous Question
                    </Button>

                    {currentQIdx < activeQuiz.questions.length - 1 ? (
                      <Button size="sm" onClick={() => setCurrentQIdx((i) => i + 1)}>
                        Next Question <ChevronRight className="w-4 h-4" />
                      </Button>
                    ) : (
                      <Button size="sm" onClick={handleSubmitQuiz}>
                        Submit Quiz
                      </Button>
                    )}
                  </div>
                </Card>
              )
            )}
          </div>
        )}

        {/* Flashcards Tab */}
        {activeTab === 'flashcards' && (
          <div className="space-y-5">
            <Card className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#1E293B]">Active Recall Flashcards</h3>
                <p className="text-xs text-[#64748B]">
                  Generate front/back revision cards directly from your selected document.
                </p>
              </div>
              <Button onClick={() => handleGenerateFlashcards(false)} disabled={isLoading || !selectedDocId}>
                <Sparkles className="w-4 h-4" /> Create Flashcards
              </Button>
            </Card>

            {isLoading && (
              <Card>
                <Loader
                  label={
                    cloudRetry
                      ? `Cloud AI retry ${cloudRetry.retryNumber}/${cloudRetry.maxRetries} in ${(cloudRetry.delayMs / 1000).toFixed(1)}s...`
                      : 'Generating flashcards...'
                  }
                />
              </Card>
            )}

            {flashcards.length > 0 && !isLoading && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>
                    Card {cardIdx + 1} of {flashcards.length}
                  </span>
                  <span className="capitalize">Status: {flashcards[cardIdx]?.status}</span>
                </div>

                <Flashcard
                  card={flashcards[cardIdx]}
                  onMarkKnown={async () => {
                    const card = flashcards[cardIdx];
                    await storageService.updateFlashcardStatus(card.id, 'known');
                    setFlashcards((prev) =>
                      prev.map((c) => (c.id === card.id ? { ...c, status: 'known' } : c))
                    );
                    if (cardIdx < flashcards.length - 1) setCardIdx((i) => i + 1);
                  }}
                  onMarkReview={async () => {
                    const card = flashcards[cardIdx];
                    await storageService.updateFlashcardStatus(card.id, 'review');
                    if (cardIdx < flashcards.length - 1) setCardIdx((i) => i + 1);
                  }}
                />

                <div className="flex justify-center gap-3">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cardIdx === 0}
                    onClick={() => setCardIdx((i) => i - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cardIdx >= flashcards.length - 1}
                    onClick={() => setCardIdx((i) => i + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <CloudConsentModal
        isOpen={Boolean(pendingConsentAction)}
        onClose={() => setPendingConsentAction(null)}
        onConfirm={() => {
          const action = pendingConsentAction;
          setPendingConsentAction(null);
          if (action?.taskName === 'Document Summary') {
            const controller = new AbortController();
            summaryAbortControllerRef.current = controller;
            setSummaryProgress({
              startedAt: performance.now(),
              elapsedMs: 0,
              streamedText: '',
            });
            executeWithPrivacyCheck({
              ...action,
              allowCloud: true,
              signal: controller.signal,
            }).finally(() => {
              if (summaryAbortControllerRef.current === controller) {
                summaryAbortControllerRef.current = null;
                setSummaryProgress(null);
              }
            });
          } else if (action) {
            executeWithPrivacyCheck({ ...action, allowCloud: true });
          }
        }}
        reason={`Local AI is unavailable on this browser for ${pendingConsentAction?.taskName || 'this task'}. Allow sending excerpts from the selected document to Cloud AI?`}
        documentNames={
          documents.filter((d) => String(d.id) === String(selectedDocId)).map((d) => d.name)
        }
        excerptCount={1}
      />
    </MainLayout>
  );
}
