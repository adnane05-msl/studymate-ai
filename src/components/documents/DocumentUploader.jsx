import { useRef, useState } from 'react';
import { UploadCloud, FileText } from 'lucide-react';
import { Button } from '../common/Button.jsx';
import { Loader } from '../common/Loader.jsx';

export function DocumentUploader({ onUpload, compact = false }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [subject, setSubject] = useState('Probability & Statistics');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState(null);

  const processFiles = async (fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    setError(null);
    setIsUploading(true);
    try {
      await onUpload(file, subject);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="text-xs font-medium text-[#64748B]" htmlFor="doc-subject">
            Subject / Course tag:
          </label>
          <input
            id="doc-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Probability, Algorithms, Biology..."
            className="flex-1 max-w-xs px-3 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
          />
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          processFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-2xl transition-colors text-center ${
          compact ? 'p-4' : 'p-8'
        } ${
          isDragging
            ? 'border-[#7C3AED] bg-[#EDE9FE]/50'
            : 'border-[#E2E8F0] bg-white hover:border-[#A78BFA]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          className="hidden"
          onChange={(e) => processFiles(e.target.files)}
        />

        {isUploading ? (
          <div className="flex justify-center py-3">
            <Loader label="Extracting text locally with PDF.js and saving to IndexedDB..." />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-11 h-11 rounded-2xl bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-[#1E293B]">
              Drag & drop a PDF or TXT course document here
            </p>
            <p className="text-xs text-[#64748B]">
              Extracted locally in your browser. Files stay on your device by default.
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => inputRef.current?.click()}
              className="mt-1"
            >
              <FileText className="w-4 h-4" /> Browse File
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#EF4444]/30 text-xs text-[#991B1B]">
          {error}
        </div>
      )}
    </div>
  );
}
