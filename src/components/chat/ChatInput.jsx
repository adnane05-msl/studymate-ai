import { useRef } from 'react';
import { Paperclip, Send, Square, Sparkles, Cpu, Cloud } from 'lucide-react';
import { Button } from '../common/Button.jsx';
import { DocumentAttachment } from './DocumentAttachment.jsx';

const MODES = [
  { id: 'auto', label: 'Auto', icon: Sparkles },
  { id: 'local', label: 'Local', icon: Cpu },
  { id: 'cloud', label: 'Cloud', icon: Cloud },
];

export function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isGenerating,
  mode,
  onModeChange,
  attachedDocuments,
  onDetachDocument,
  onUploadFile,
  isOnline,
}) {
  const fileInputRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && value.trim()) {
        onSend();
      }
    }
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3 shadow-xs">
      <DocumentAttachment documents={attachedDocuments} onDetach={onDetachDocument} />

      <textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask about your attached course, request a quiz, or explore a new topic..."
        className="w-full resize-none text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none max-h-40"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] mt-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile?.(file);
              e.target.value = '';
            }}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            title="Import PDF or TXT locally"
          >
            <Paperclip className="w-3.5 h-3.5" /> Attach PDF/TXT
          </Button>

          <div className="inline-flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-0.5">
            {MODES.map(({ id, label, icon: Icon }) => {
              const disabled = id === 'cloud' && !isOnline;
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onModeChange(id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? id === 'local'
                        ? 'bg-[#D1FAE5] text-[#065F46]'
                        : id === 'cloud'
                          ? 'bg-[#DBEAFE] text-[#1E40AF]'
                          : 'bg-[#EDE9FE] text-[#6D28D9]'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isGenerating ? (
            <Button size="sm" variant="danger" onClick={onStop}>
              <Square className="w-3.5 h-3.5" /> Stop
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={onSend}
              disabled={!value.trim()}
            >
              <Send className="w-3.5 h-3.5" /> Send
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
