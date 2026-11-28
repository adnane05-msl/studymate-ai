import { FileText, FileType2, BookOpen, Sparkles, HelpCircle, Trash2, ShieldCheck } from 'lucide-react';
import { Card } from '../common/Card.jsx';
import { Button } from '../common/Button.jsx';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentCard({
  doc,
  onOpen,
  onSummarize,
  onQuiz,
  onDelete,
}) {
  const isPdf = doc.type === 'pdf';

  return (
    <Card className="flex flex-col justify-between gap-4 hover:border-[#A78BFA]/70 transition-colors">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPdf ? 'bg-[#EDE9FE] text-[#7C3AED]' : 'bg-[#DBEAFE] text-[#2563EB]'
              }`}
            >
              {isPdf ? <FileText className="w-5 h-5" /> : <FileType2 className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-sm text-[#1E293B] truncate" title={doc.name}>
                {doc.name}
              </h3>
              <span className="inline-block mt-0.5 px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#F1F5F9] text-[#64748B]">
                {doc.subject || 'General'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDelete?.(doc)}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-[#FEF2F2]"
            title="Delete document"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs text-[#64748B] bg-[#F8FAFC] rounded-xl p-2.5">
          <div>
            <span className="block text-[10px] uppercase tracking-wide">Size</span>
            <span className="font-medium text-[#1E293B]">{formatBytes(doc.size)}</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wide">Pages</span>
            <span className="font-medium text-[#1E293B]">{doc.pageCount || 1}</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wide">Added</span>
            <span className="font-medium text-[#1E293B]">
              {new Date(doc.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <p className="inline-flex items-center gap-1.5 text-[11px] text-[#065F46] bg-[#D1FAE5]/60 px-2.5 py-1 rounded-lg">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
          Stored locally on your device
        </p>
      </div>

      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E8F0]">
        <Button size="sm" variant="outline" onClick={() => onOpen?.(doc)} className="flex-1">
          <BookOpen className="w-3.5 h-3.5" /> Open
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onSummarize?.(doc)} className="flex-1">
          <Sparkles className="w-3.5 h-3.5" /> Summarize
        </Button>
        <Button size="sm" variant="primary" onClick={() => onQuiz?.(doc)} className="w-full">
          <HelpCircle className="w-3.5 h-3.5" /> Generate Quiz
        </Button>
      </div>
    </Card>
  );
}
