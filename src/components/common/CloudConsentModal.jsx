import { ShieldAlert, Cloud, Lock } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { Button } from './Button.jsx';

export function CloudConsentModal({
  isOpen,
  onClose,
  onConfirm,
  reason = '',
  documentNames = [],
  excerptCount = 0,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Cloud Processing Permission">
      <div className="space-y-4 text-sm">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#DBEAFE]/60 border border-[#2563EB]/20">
          <ShieldAlert className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-[#1E293B]">
              Explicit Consent Required Before Cloud Transfer
            </p>
            <p className="text-xs text-[#475569]">{reason}</p>
          </div>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2 text-xs text-[#475569]">
          <div className="flex items-center gap-2 font-medium text-[#1E293B]">
            <Lock className="w-3.5 h-3.5 text-[#7C3AED]" />
            What will be shared with Cloud AI (Gemini):
          </div>
          {documentNames.length > 0 ? (
            <ul className="list-disc ml-5 space-y-1">
              <li>
                Only relevant excerpts ({excerptCount > 0 ? `${excerptCount} passage(s)` : 'selected text'}) from:{' '}
                <strong className="text-[#1E293B]">{documentNames.join(', ')}</strong>
              </li>
              <li>Your full local library and unrelated chat history are NOT uploaded.</li>
            </ul>
          ) : (
            <p>Only the exercise / prompt text you entered for this request.</p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel (Keep Local)
          </Button>
          <Button variant="cloud" onClick={onConfirm}>
            <Cloud className="w-4 h-4" /> Allow Cloud AI for This Request
          </Button>
        </div>
      </div>
    </Modal>
  );
}
