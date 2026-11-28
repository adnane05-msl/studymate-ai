import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FolderOpen, Sparkles, Edit3 } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout.jsx';
import { DocumentUploader } from '../components/documents/DocumentUploader.jsx';
import { DocumentCard } from '../components/documents/DocumentCard.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { Button } from '../components/common/Button.jsx';
import { SkeletonCard } from '../components/common/Loader.jsx';
import { useToast } from '../components/common/Toast.jsx';
import { useDocuments } from '../hooks/useDocuments.js';
import { DEMO_COURSE_FILENAME, DEMO_COURSE_TEXT } from '../utils/sampleCourse.js';

export default function Documents() {
  const { documents, loading, uploadDocument, renameDocument, deleteDocument } = useDocuments();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [viewingDoc, setViewingDoc] = useState(null);
  const [renamingDoc, setRenamingDoc] = useState(null);
  const [renameName, setRenameName] = useState('');
  const [renameSubject, setRenameSubject] = useState('');

  const subjects = useMemo(() => {
    const unique = new Set(documents.map((d) => d.subject || 'General'));
    return ['All', ...unique];
  }, [documents]);

  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      const matchesSubject =
        subjectFilter === 'All' || (doc.subject || 'General') === subjectFilter;
      const matchesQuery =
        !query.trim() ||
        doc.name.toLowerCase().includes(query.toLowerCase()) ||
        (doc.subject || '').toLowerCase().includes(query.toLowerCase());
      return matchesSubject && matchesQuery;
    });
  }, [documents, query, subjectFilter]);

  const handleUpload = async (file, subject) => {
    const doc = await uploadDocument(file, subject);
    showToast(`"${doc.name}" imported and stored locally.`, 'success');
  };

  const handleLoadDemoCourse = async () => {
    const file = new File([DEMO_COURSE_TEXT], DEMO_COURSE_FILENAME, {
      type: 'text/plain',
    });
    const doc = await uploadDocument(file, 'Probability & Statistics');
    showToast(`Loaded sample course "${doc.name}" locally.`, 'success');
  };

  const openRenameModal = (doc) => {
    setRenamingDoc(doc);
    setRenameName(doc.name);
    setRenameSubject(doc.subject || 'General');
  };

  const handleSaveRename = async (e) => {
    e.preventDefault();
    if (!renamingDoc || !renameName.trim()) return;
    await renameDocument(renamingDoc.id, renameName.trim(), renameSubject.trim() || 'General');
    setRenamingDoc(null);
    showToast('Document updated.', 'success');
  };

  const handleDelete = async (doc) => {
    await deleteDocument(doc.id);
    showToast(`Deleted "${doc.name}" from local storage.`, 'info');
  };

  return (
    <MainLayout title="My Documents">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#1E293B]">Personal Course Library</h2>
            <p className="text-sm text-[#64748B]">
              All documents are extracted in your browser and stored locally in IndexedDB.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={handleLoadDemoCourse}>
            <Sparkles className="w-4 h-4" /> Load Demo Probability Course
          </Button>
        </div>

        <DocumentUploader onUpload={handleUpload} />

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents by name or subject..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3.5 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
          >
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : filteredDocs.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No documents found"
            description="Upload a course PDF or TXT file above, or load the sample Discrete Random Variables course to test Local & Hybrid AI."
            action={
              <Button size="sm" onClick={handleLoadDemoCourse}>
                <Sparkles className="w-4 h-4" /> Load Sample Course
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocs.map((doc) => (
              <DocumentCard
                key={doc.id}
                doc={doc}
                onOpen={(d) => setViewingDoc(d)}
                onSummarize={(d) =>
                  navigate('/study-space', { state: { tab: 'summaries', documentId: d.id } })
                }
                onQuiz={(d) =>
                  navigate('/study-space', { state: { tab: 'quizzes', documentId: d.id } })
                }
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>

      {/* Document Viewer Modal */}
      <Modal
        isOpen={Boolean(viewingDoc)}
        onClose={() => setViewingDoc(null)}
        title={viewingDoc?.name || 'Document Preview'}
        maxWidth="max-w-3xl"
      >
        {viewingDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>
                Subject: <strong className="text-[#1E293B]">{viewingDoc.subject}</strong> •{' '}
                {viewingDoc.pageCount} page(s)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const d = viewingDoc;
                    setViewingDoc(null);
                    openRenameModal(d);
                  }}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Rename
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const id = viewingDoc.id;
                    setViewingDoc(null);
                    navigate('/assistant', { state: { documentId: id } });
                  }}
                >
                  Ask AI Assistant
                </Button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap text-xs leading-relaxed bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 max-h-[55vh] overflow-y-auto text-[#1E293B]">
              {viewingDoc.extractedText}
            </pre>
          </div>
        )}
      </Modal>

      {/* Rename Modal */}
      <Modal
        isOpen={Boolean(renamingDoc)}
        onClose={() => setRenamingDoc(null)}
        title="Rename Document"
      >
        <form onSubmit={handleSaveRename} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Document Name</label>
            <input
              type="text"
              value={renameName}
              onChange={(e) => setRenameName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Subject</label>
            <input
              type="text"
              value={renameSubject}
              onChange={(e) => setRenameSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRenamingDoc(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </MainLayout>
  );
}
