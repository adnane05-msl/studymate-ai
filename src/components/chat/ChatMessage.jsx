import { Copy, RotateCcw, FileText, Sparkles, Clock, Check } from 'lucide-react';
import { useState } from 'react';
import { AIBadge } from '../common/AIBadge.jsx';
import { MarkdownRenderer } from '../common/MarkdownRenderer.jsx';

export function ChatMessage({
  message,
  onRegenerate,
  onRetry,
  retryDisabled = false,
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-2xl rounded-2xl rounded-tr-sm bg-[#EDE9FE] text-[#1E293B] px-4 py-3 space-y-2 shadow-xs">
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
          {message.attachedNames?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {message.attachedNames.map((name, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 text-[11px] font-medium text-[#6D28D9]"
                >
                  <FileText className="w-3 h-3" /> {name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const isError = message.isError;

  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#A78BFA] text-white flex items-center justify-center shrink-0 mt-0.5">
        <Sparkles className="w-4 h-4" />
      </div>

      <div
        className={`flex-1 min-w-0 rounded-2xl rounded-tl-sm border p-4 space-y-3 ${
          isError
            ? 'bg-[#FEF2F2] border-[#EF4444]/30'
            : 'bg-white border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
        }`}
      >
        {!isError && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
            <div className="flex flex-wrap items-center gap-2">
              <AIBadge mode={message.actualMode || 'cloud'} modelName={message.modelName} />
              {message.routingReason && (
                <span className="text-xs text-[#64748B]">{message.routingReason}</span>
              )}
            </div>
            {typeof message.durationMs === 'number' && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                <Clock className="w-3 h-3" /> {(message.durationMs / 1000).toFixed(2)}s
              </span>
            )}
          </div>
        )}

        {isError ? (
          <>
            <p className="text-sm text-[#991B1B]">{message.content}</p>
            {message.isRetryable && onRetry && (
              <button
                type="button"
                onClick={() => onRetry(message)}
                disabled={retryDisabled}
                className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#1E293B] px-2 py-1 rounded-lg hover:bg-white/70 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry
              </button>
            )}
          </>
        ) : (
          <MarkdownRenderer content={message.content} />
        )}

        {message.sources?.length > 0 && (
          <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#64748B]">Sources:</span>
            {message.sources.map((src, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#1E293B]"
              >
                <FileText className="w-3 h-3 text-[#7C3AED]" />
                {src.documentName} (p.{src.pageNumber})
              </span>
            ))}
          </div>
        )}

        {!isError && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#1E293B] px-2 py-1 rounded-lg hover:bg-[#F8FAFC]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {onRegenerate && (
              <button
                type="button"
                onClick={() => onRegenerate(message)}
                className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#1E293B] px-2 py-1 rounded-lg hover:bg-[#F8FAFC]"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Regenerate
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
