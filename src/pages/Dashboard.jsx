import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  BookOpen,
  HelpCircle,
  Layers,
  Compass,
  FileCheck2,
  Cpu,
  Cloud,
  FileText,
  Activity,
  Download,
  ArrowRight,
} from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout.jsx';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { AIBadge } from '../components/common/AIBadge.jsx';
import { useToast } from '../components/common/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useAI } from '../contexts/AIContext.jsx';
import { useDocuments } from '../hooks/useDocuments.js';
import { storageService } from '../services/storageService.js';

export default function Dashboard() {
  const { user } = useAuth();
  const { localStatus, cloudStatus, downloadProgress, isInitializingLocal, triggerLocalModelDownload } = useAI();
  const { documents } = useDocuments();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const userId = user?.uid || 'local-guest';

  const [stats, setStats] = useState({
    uploadedDocuments: 0,
    generatedQuizzes: 0,
    studySessions: 0,
    examsSolved: 0,
  });
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    (async () => {
      const [s, act] = await Promise.all([
        storageService.getLocalStats(userId),
        storageService.getRecentActivities(userId, 6),
      ]);
      setStats(s);
      setActivities(act);
    })();
  }, [userId, documents.length]);

  const statCards = [
    { label: 'Uploaded Documents', value: stats.uploadedDocuments, icon: FileText },
    { label: 'Generated Quizzes', value: stats.generatedQuizzes, icon: HelpCircle },
    { label: 'Study Sessions', value: stats.studySessions, icon: BookOpen },
    { label: 'Exams Solved', value: stats.examsSolved, icon: FileCheck2 },
  ];

  const quickActions = [
    { title: 'Upload a Document', desc: 'Import PDF or TXT locally', icon: UploadCloud, to: '/documents' },
    { title: 'Summarize a Course', desc: 'Local AI course digest', icon: BookOpen, to: '/study-space', state: { tab: 'summaries' } },
    { title: 'Generate a Quiz', desc: 'Test your knowledge', icon: HelpCircle, to: '/study-space', state: { tab: 'quizzes' } },
    { title: 'Create Flashcards', desc: 'Active recall cards', icon: Layers, to: '/study-space', state: { tab: 'flashcards' } },
    { title: 'Learn a New Topic', desc: 'Explore with Cloud AI', icon: Compass, to: '/assistant' },
    { title: 'Solve an Exam', desc: '7-step exam solver', icon: FileCheck2, to: '/exam-solver' },
  ];

  const handleInitLocalAI = async () => {
    try {
      const status = await triggerLocalModelDownload();
      showToast(status.reason, status.ready ? 'success' : 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  return (
    <MainLayout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#7C3AED] via-[#6D28D9] to-[#4F46E5] p-6 sm:p-8 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-semibold">
              Welcome back! Ready to learn something new?
            </h2>
            <p className="text-sm text-white/85 max-w-xl">
              Learn locally from your personal course files, and explore missing concepts with Cloud AI.
            </p>
          </div>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => navigate('/assistant')}
            className="bg-white text-[#6D28D9] hover:bg-[#EDE9FE] shrink-0"
          >
            Start Studying <ArrowRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Real Recorded Statistics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map(({ label, value, icon: Icon }) => (
            <Card key={label} className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[#64748B]">{label}</p>
                <p className="text-2xl font-semibold text-[#1E293B] mt-1">{value}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
            </Card>
          ))}
        </div>

        {/* Hybrid AI Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="space-y-2.5 border-[#10B981]/30">
            <div className="flex items-center justify-between">
              <AIBadge mode="local" />
              <span
                className={`text-xs font-semibold ${
                  localStatus.ready
                    ? 'text-[#10B981]'
                    : localStatus.downloadable
                      ? 'text-[#F59E0B]'
                      : 'text-[#64748B]'
                }`}
              >
                {localStatus.ready
                  ? 'Available & Ready'
                  : localStatus.downloadable
                    ? 'Ready to Download'
                    : 'Unavailable'}
              </span>
            </div>
            <p className="text-xs text-[#64748B]">{localStatus.reason}</p>
            {localStatus.downloadable && (
              <Button size="sm" variant="secondary" onClick={handleInitLocalAI} disabled={isInitializingLocal}>
                <Download className="w-3.5 h-3.5" />
                {isInitializingLocal
                  ? `Downloading (${downloadProgress ?? 0}%)...`
                  : 'Initialize Local AI (Gemini Nano)'}
              </Button>
            )}
          </Card>

          <Card className="space-y-2.5 border-[#2563EB]/30">
            <div className="flex items-center justify-between">
              <AIBadge mode="cloud" modelName={cloudStatus.modelName} />
              <span
                className={`text-xs font-semibold ${
                  cloudStatus.ready ? 'text-[#2563EB]' : 'text-[#F59E0B]'
                }`}
              >
                {cloudStatus.ready ? 'Connected' : cloudStatus.status}
              </span>
            </div>
            <p className="text-xs text-[#64748B]">{cloudStatus.reason}</p>
            <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-[#10B981]" /> Local: On-Device
              </span>
              <span className="inline-flex items-center gap-1">
                <Cloud className="w-3.5 h-3.5 text-[#2563EB]" /> Cloud: {cloudStatus.modelName}
              </span>
            </div>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-[#1E293B]">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {quickActions.map(({ title, desc, icon: Icon, to, state }) => (
              <Card
                key={title}
                onClick={() => navigate(to, state ? { state } : undefined)}
                className="flex items-center gap-4 cursor-pointer hover:border-[#7C3AED] transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#1E293B]">{title}</h4>
                  <p className="text-xs text-[#64748B]">{desc}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Recent Documents & Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1E293B]">Recent Documents</h3>
              <button
                type="button"
                onClick={() => navigate('/documents')}
                className="text-xs text-[#7C3AED] font-medium hover:underline"
              >
                View all
              </button>
            </div>
            {documents.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">
                No documents uploaded yet. Upload a PDF or TXT in My Documents.
              </p>
            ) : (
              <div className="space-y-2">
                {documents.slice(0, 4).map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => navigate('/assistant', { state: { documentId: doc.id } })}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EDE9FE]/40 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#7C3AED] shrink-0" />
                      <span className="text-xs font-medium text-[#1E293B] truncate">{doc.name}</span>
                    </div>
                    <span className="text-[11px] text-[#64748B] shrink-0">{doc.pageCount} p.</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h3 className="text-sm font-semibold text-[#1E293B]">Recent Activity</h3>
            {activities.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">
                No study activity recorded yet. Start a chat, summary, or quiz!
              </p>
            ) : (
              <div className="space-y-2">
                {activities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8FAFC]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Activity className="w-4 h-4 text-[#7C3AED] shrink-0" />
                      <span className="text-xs text-[#1E293B] truncate">{act.title}</span>
                    </div>
                    {act.mode && <AIBadge mode={act.mode} />}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
