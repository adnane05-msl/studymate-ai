import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Sparkles,
  FileText,
  BookOpen,
  HelpCircle,
  Compass,
  Calculator,
  Paperclip,
  Check,
} from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout.jsx';
import { ChatHistory } from '../components/chat/ChatHistory.jsx';
import { ChatMessage } from '../components/chat/ChatMessage.jsx';
import { ChatInput } from '../components/chat/ChatInput.jsx';
import { CloudConsentModal } from '../components/common/CloudConsentModal.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { Logo } from '../components/common/Logo.jsx';
import { useToast } from '../components/common/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useAI } from '../contexts/AIContext.jsx';
import { useDocuments } from '../hooks/useDocuments.js';
import { storageService } from '../services/storageService.js';
import {
  executeRoutedGeneration,
  planHybridRoute,
} from '../services/hybridRouter.js';

const SUGGESTIONS = [
  {
    label: 'Summarize my document',
    prompt: 'Summarize my attached document with key notions and formulas.',
    icon: BookOpen,
  },
  {
    label: 'Generate a quiz',
    prompt: 'Generate 5 multiple-choice questions based on my attached document.',
    icon: HelpCircle,
  },
  {
    label: 'Explain a new concept',
    prompt: 'Explain continuous random variables and probability density functions, as I do not have this chapter yet.',
    icon: Compass,
  },
  {
    label: 'Help me solve an exercise',
    prompt: 'Help me solve this probability exercise step by step: A fair die is rolled twice. Find P(sum >= 9).',
    icon: Calculator,
  },
];

export default function Assistant() {
  const { user, preferences } = useAuth();
  const { isOnline, refreshStatuses } = useAI();
  const { documents, uploadDocument } = useDocuments();
  const { showToast } = useToast();
  const location = useLocation();

  const userId = user?.uid || 'local-guest';

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [attachedIds, setAttachedIds] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState(preferences?.defaultMode || 'auto');
  const [isGenerating, setIsGenerating] = useState(false);
  const [cloudRetry, setCloudRetry] = useState(null);
  const [retryableMessageIds, setRetryableMessageIds] = useState(() => new Set());
  const [pendingConsent, setPendingConsent] = useState(null);
  const [showDocPanel, setShowDocPanel] = useState(true);

  const abortRef = useRef(null);
  const generationLockRef = useRef(false);
  const retryRequestsRef = useRef(new Map());
  const bottomRef = useRef(null);

  const attachedDocuments = documents.filter((d) => attachedIds.includes(d.id));

  const loadConversations = async () => {
    const list = await storageService.getConversations(userId);
    setConversations(list);
    return list;
  };

  useEffect(() => {
    (async () => {
      const list = await loadConversations();
      const preselectedDocId = location.state?.documentId;
      if (preselectedDocId) {
        setAttachedIds([preselectedDocId]);
      }
      if (list.length > 0 && !activeConvId) {
        setActiveConvId(list[0].id);
        const msgs = await storageService.getMessages(list[0].id);
        setMessages(msgs);
        if (!preselectedDocId && list[0].documentIds?.length) {
          setAttachedIds(list[0].documentIds);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleSelectConversation = async (conv) => {
    setActiveConvId(conv.id);
    const msgs = await storageService.getMessages(conv.id);
    setMessages(msgs);
    setAttachedIds(conv.documentIds || []);
  };

  const handleCreateNewChat = async () => {
    const conv = await storageService.createConversation({
      userId,
      title: 'New Study Chat',
      documentIds: attachedIds,
    });
    await loadConversations();
    setActiveConvId(conv.id);
    setMessages([]);
    return conv;
  };

  const handleRenameConversation = async (id, title) => {
    await storageService.updateConversation(id, { title });
    await loadConversations();
  };

  const handleDeleteConversation = async (id) => {
    await storageService.deleteConversation(id);
    const list = await loadConversations();
    if (activeConvId === id) {
      if (list.length > 0) {
        await handleSelectConversation(list[0]);
      } else {
        setActiveConvId(null);
        setMessages([]);
      }
    }
  };

  const toggleAttachDoc = async (docId) => {
    const next = attachedIds.includes(docId)
      ? attachedIds.filter((id) => id !== docId)
      : [...attachedIds, docId];
    setAttachedIds(next);
    if (activeConvId) {
      await storageService.updateConversation(activeConvId, { documentIds: next });
    }
  };

  const handleUploadInline = async (file) => {
    try {
      const doc = await uploadDocument(file, 'Course Material');
      const next = [...attachedIds, doc.id];
      setAttachedIds(next);
      if (activeConvId) {
        await storageService.updateConversation(activeConvId, { documentIds: next });
      }
      showToast(`Imported "${doc.name}" locally (${doc.pageCount} page(s)).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const runGeneration = async ({
    promptText,
    convId,
    cloudConsentGranted = false,
    shareDocumentExcerpts = false,
    skipUserMessage = false,
    attachedDocumentsOverride = attachedDocuments,
    modeOverride = mode,
    decisionOverride = null,
    responseLanguageOverride = preferences?.responseLanguage || 'auto',
    detailLevelOverride = preferences?.detailLevel || 'medium',
    replaceErrorMessageId = null,
  }) => {
    if (generationLockRef.current) return;
    generationLockRef.current = true;
    setIsGenerating(true);
    setCloudRetry(null);
    const controller = new AbortController();
    abortRef.current = controller;
    let decisionForRetry = decisionOverride;
    let grantedExcerptsForRetry = shareDocumentExcerpts;

    try {
      if (!skipUserMessage) {
        const userMsg = await storageService.addMessage({
          userId,
          conversationId: convId,
          role: 'user',
          content: promptText,
          attachedNames: attachedDocumentsOverride.map((d) => d.name),
        });
        setMessages((prev) => [...prev, userMsg]);
      }

      const decision =
        decisionOverride ||
        (await planHybridRoute({
          requestedMode: modeOverride,
          prompt: promptText,
          attachedDocuments: attachedDocumentsOverride,
          cloudConsentGranted,
        }));
      decisionForRetry = decision;
      grantedExcerptsForRetry =
        shareDocumentExcerpts ||
        (cloudConsentGranted && decision.relevantChunks.length > 0);

      if (!decision.canExecute) {
        if (decision.requiresCloudConsent) {
          setPendingConsent({
            promptText,
            convId,
            decision,
          });
          setIsGenerating(false);
          return;
        }

        const errMsg = await storageService.addMessage({
          userId,
          conversationId: convId,
          role: 'assistant',
          content: decision.routingReason,
          isError: true,
          requestedMode: modeOverride,
          actualMode: decision.selectedMode,
          routingReason: decision.routingReason,
        });
        setMessages((prev) => [...prev, errMsg]);
        if (decision.canOfferCloudFallback) {
          showToast(
            'Local AI unavailable. Switch mode to Auto or Cloud to use Cloud AI with consent.',
            'info'
          );
        }
        return;
      }

      const result = await executeRoutedGeneration({
        decision,
        prompt: promptText,
        attachedDocuments: attachedDocumentsOverride,
        responseLanguage: responseLanguageOverride,
        detailLevel: detailLevelOverride,
        shareDocumentExcerpts: grantedExcerptsForRetry,
        signal: controller.signal,
        onRetry: setCloudRetry,
      });

      const assistantMessageData = {
        userId,
        conversationId: convId,
        role: 'assistant',
        content: result.text,
        isError: false,
        isRetryable: false,
        requestedMode: result.requestedMode,
        actualMode: result.actualMode,
        modelName: result.modelName,
        inferenceSource: result.inferenceSource,
        routingReason: result.routingReason,
        sources: result.sources,
        durationMs: result.durationMs,
      };
      if (replaceErrorMessageId != null) {
        const assistantMsg = await storageService.updateMessage(
          replaceErrorMessageId,
          assistantMessageData
        );
        retryRequestsRef.current.delete(replaceErrorMessageId);
        setRetryableMessageIds((previous) => {
          const next = new Set(previous);
          next.delete(replaceErrorMessageId);
          return next;
        });
        setMessages((prev) =>
          prev.map((message) =>
            message.id === replaceErrorMessageId ? assistantMsg : message
          )
        );
      } else {
        const assistantMsg = await storageService.addMessage(assistantMessageData);
        setMessages((prev) => [...prev, assistantMsg]);
      }

      await storageService.logActivity({
        userId,
        type: 'chat_turn',
        title: promptText.slice(0, 60),
        mode: result.actualMode,
        details: result.routingReason,
      });

      await refreshStatuses();
    } catch (err) {
      if (err?.name === 'AbortError') {
        showToast('Generation stopped.', 'info');
      } else {
        const messageText = err instanceof Error ? err.message : String(err);
        const isRetryableCloudError =
          err?.code === 'CLOUD_TEMPORARY_UNAVAILABLE';
        const errorMessageData = {
          userId,
          conversationId: convId,
          role: 'assistant',
          content: messageText,
          isError: true,
          isRetryable: isRetryableCloudError,
        };
        let errMsg;
        if (replaceErrorMessageId != null) {
          errMsg = await storageService.updateMessage(
            replaceErrorMessageId,
            errorMessageData
          );
          setMessages((prev) =>
            prev.map((message) =>
              message.id === replaceErrorMessageId ? errMsg : message
            )
          );
        } else {
          errMsg = await storageService.addMessage(errorMessageData);
          setMessages((prev) => [...prev, errMsg]);
        }
        if (isRetryableCloudError) {
          retryRequestsRef.current.set(errMsg.id, {
            promptText,
            convId,
            skipUserMessage: true,
            attachedDocumentsOverride,
            modeOverride,
            decisionOverride: decisionForRetry,
            responseLanguageOverride,
            detailLevelOverride,
            shareDocumentExcerpts: grantedExcerptsForRetry,
            replaceErrorMessageId: errMsg.id,
          });
          setRetryableMessageIds((previous) => new Set(previous).add(errMsg.id));
        } else if (replaceErrorMessageId != null) {
          retryRequestsRef.current.delete(replaceErrorMessageId);
          setRetryableMessageIds((previous) => {
            const next = new Set(previous);
            next.delete(replaceErrorMessageId);
            return next;
          });
        }
      }
    } finally {
      setIsGenerating(false);
      generationLockRef.current = false;
      setCloudRetry(null);
      abortRef.current = null;
      await loadConversations();
    }
  };

  const handleRetryMessage = (message) => {
    if (generationLockRef.current) return;
    const request = retryRequestsRef.current.get(message.id);
    if (!request) return;
    runGeneration(request);
  };

  const handleSend = async (overridePrompt = null) => {
    const promptText = (overridePrompt ?? input).trim();
    if (!promptText || isGenerating) return;
    if (!overridePrompt) setInput('');

    let convId = activeConvId;
    if (!convId) {
      const created = await storageService.createConversation({
        userId,
        title: promptText.slice(0, 42),
        documentIds: attachedIds,
      });
      convId = created.id;
      setActiveConvId(convId);
    } else if (messages.length === 0) {
      await storageService.updateConversation(convId, {
        title: promptText.slice(0, 42),
        documentIds: attachedIds,
      });
    }

    await runGeneration({ promptText, convId });
  };

  const handleRegenerate = async (assistantMessage) => {
    const idx = messages.findIndex((m) => m.id === assistantMessage.id);
    if (idx <= 0) return;
    const prevUser = [...messages].slice(0, idx).reverse().find((m) => m.role === 'user');
    if (!prevUser) return;
    await runGeneration({
      promptText: prevUser.content,
      convId: activeConvId,
      skipUserMessage: true,
    });
  };

  return (
    <MainLayout title="AI Assistant">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-7.5rem)] min-h-[560px]">
        {/* Left: Conversation History */}
        <div className="hidden lg:block lg:col-span-3 h-full min-h-0">
          <ChatHistory
            conversations={conversations}
            activeId={activeConvId}
            onSelect={handleSelectConversation}
            onCreateNew={handleCreateNewChat}
            onRename={handleRenameConversation}
            onDelete={handleDeleteConversation}
          />
        </div>

        {/* Center: Main Chat Area */}
        <div className="lg:col-span-6 xl:col-span-6 flex flex-col h-full min-h-0 bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC]/70">
            <span className="text-xs font-medium text-[#64748B]">
              {attachedDocuments.length > 0
                ? `${attachedDocuments.length} local document(s) attached`
                : 'No document attached — external questions use Cloud AI'}
            </span>
            <button
              type="button"
              onClick={() => setShowDocPanel((v) => !v)}
              className="text-xs font-medium text-[#7C3AED] hover:underline"
            >
              {showDocPanel ? 'Hide Docs Panel' : 'Show Docs Panel'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-center">
                    <Logo size="lg" />
                  </div>
                  <h2 className="text-xl font-semibold text-[#1E293B] pt-2">
                    How can I help you study today?
                  </h2>
                  <p className="text-sm text-[#64748B] max-w-md">
                    Attach a local course PDF/TXT for private on-device study, or ask broader questions with Cloud AI.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
                  {SUGGESTIONS.map((s) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => handleSend(s.prompt)}
                        className="flex items-center gap-3 text-left p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 hover:bg-[#EDE9FE]/50 hover:border-[#A78BFA] transition-colors cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-medium text-[#1E293B]">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onRegenerate={handleRegenerate}
                  onRetry={
                    retryableMessageIds.has(msg.id) ? handleRetryMessage : undefined
                  }
                  retryDisabled={isGenerating}
                />
              ))
            )}

            {isGenerating && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] max-w-xs">
                <Loader
                  label={
                    cloudRetry
                      ? `Cloud AI retry ${cloudRetry.retryNumber}/${cloudRetry.maxRetries} in ${(cloudRetry.delayMs / 1000).toFixed(1)}s...`
                      : 'Generating response...'
                  }
                />
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="p-3 border-t border-[#E2E8F0] bg-[#F8FAFC]/50">
            <ChatInput
              value={input}
              onChange={setInput}
              onSend={() => handleSend()}
              onStop={() => abortRef.current?.abort()}
              isGenerating={isGenerating}
              mode={mode}
              onModeChange={setMode}
              attachedDocuments={attachedDocuments}
              onDetachDocument={(id) => toggleAttachDoc(id)}
              onUploadFile={handleUploadInline}
              isOnline={isOnline}
            />
          </div>
        </div>

        {/* Right: Attached / Available Local Documents */}
        {showDocPanel && (
          <div className="lg:col-span-3 flex flex-col h-full min-h-0 bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1E293B] inline-flex items-center gap-1.5">
                <Paperclip className="w-4 h-4 text-[#7C3AED]" /> Course Documents
              </span>
              <span className="text-xs text-[#64748B]">{documents.length}</span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {documents.length === 0 ? (
                <div className="text-center py-8 px-2 space-y-2">
                  <Sparkles className="w-6 h-6 text-[#A78BFA] mx-auto" />
                  <p className="text-xs text-[#64748B]">
                    No local documents yet. Use &ldquo;Attach PDF/TXT&rdquo; below or upload in My Documents.
                  </p>
                </div>
              ) : (
                documents.map((doc) => {
                  const selected = attachedIds.includes(doc.id);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => toggleAttachDoc(doc.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-start gap-2.5 cursor-pointer ${
                        selected
                          ? 'border-[#7C3AED] bg-[#EDE9FE]/50'
                          : 'border-[#E2E8F0] hover:border-[#A78BFA]'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                          selected ? 'bg-[#7C3AED] text-white' : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        {selected ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#1E293B] truncate">{doc.name}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {doc.pageCount} p. • {doc.subject}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      <CloudConsentModal
        isOpen={Boolean(pendingConsent)}
        onClose={() => setPendingConsent(null)}
        onConfirm={() => {
          const payload = pendingConsent;
          setPendingConsent(null);
          runGeneration({
            promptText: payload.promptText,
            convId: payload.convId,
            cloudConsentGranted: true,
            shareDocumentExcerpts: true,
            skipUserMessage: true,
          });
        }}
        reason={pendingConsent?.decision?.routingReason}
        documentNames={attachedDocuments.map((d) => d.name)}
        excerptCount={pendingConsent?.decision?.relevantChunks?.length || 0}
      />
    </MainLayout>
  );
}
