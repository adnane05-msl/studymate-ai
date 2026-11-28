import { FileText, X } from 'lucide-react';

export function DocumentAttachment({ documents = [], onDetach }) {
  if (!documents.length) return null;

  return (
    <div className="flex flex-wrap gap-1.5 pb-2">
      {documents.map((doc) => (
        <span
          key={doc.id}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] text-xs font-medium"
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="max-w-[180px] truncate">{doc.name}</span>
          {onDetach && (
            <button
              type="button"
              onClick={() => onDetach(doc.id)}
              className="hover:text-[#EF4444]"
              aria-label={`Detach ${doc.name}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </span>
      ))}
    </div>
  );
}
