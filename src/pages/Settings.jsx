import { useState } from 'react';
import {
  Cpu,
  Cloud,
  ShieldCheck,
  Trash2,
  FlaskConical,
  RefreshCw,
  Download,
} from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout.jsx';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { AIBadge } from '../components/common/AIBadge.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { useToast } from '../components/common/Toast.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useAI } from '../contexts/AIContext.jsx';
import { storageService } from '../services/storageService.js';
import { generateLocalResponse } from '../services/localAIService.js';
import { generateCloudResponse } from '../services/cloudAIService.js';

export default function Settings() {
  const { user, preferences, updatePreferences } = useAuth();
  const {
    localStatus,
    cloudStatus,
    firebaseStatus,
    refreshStatuses,
    triggerLocalModelDownload,
    downloadProgress,
    isInitializingLocal,
  } = useAI();
  const { showToast } = useToast();

  const userId = user?.uid || 'local-guest';

  const [diagLoading, setDiagLoading] = useState(null);
  const [diagResult, setDiagResult] = useState(null);
  const [cloudRetry, setCloudRetry] = useState(null);

  const handleTestLocal = async () => {
    setDiagLoading('local');
    setDiagResult(null);
    try {
      const res = await generateLocalResponse({
        prompt: 'Reply in one short sentence confirming you are running locally on-device.',
        systemPrompt: 'You are a helpful test assistant. Keep it to one short sentence.',
      });
      setDiagResult({ ok: true, mode: 'local', ...res });
    } catch (err) {
      setDiagResult({
        ok: false,
        mode: 'local',
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setDiagLoading(null);
    }
  };

  const handleTestCloud = async () => {
    setDiagLoading('cloud');
    setCloudRetry(null);
    setDiagResult(null);
    try {
      const res = await generateCloudResponse({
        prompt: 'Reply in one short sentence confirming Firebase AI Logic + App Check Cloud inference works.',
        systemPrompt: 'You are a helpful test assistant. Keep it to one short sentence.',
        onRetry: setCloudRetry,
      });
      setDiagResult({ ok: true, mode: 'cloud', ...res });
    } catch (err) {
      setDiagResult({
        ok: false,
        mode: 'cloud',
        error: err instanceof Error ? err.message : String(err),
      });
      if (err?.code === 'CLOUD_TEMPORARY_UNAVAILABLE') {
        showToast(err.message, 'error', 0, {
          label: 'Retry',
          onClick: handleTestCloud,
        });
      }
    } finally {
      setDiagLoading(null);
      setCloudRetry(null);
    }
  };

  return (
    <MainLayout title="Settings">
      <div className="max-w-4xl space-y-6">
        {/* Profile */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B]">Profile</h2>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block text-xs text-[#64748B]">Full Name</span>
              <span className="font-medium text-[#1E293B]">
                {user?.displayName || 'Guest Student'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B]">Email / Account Type</span>
              <span className="font-medium text-[#1E293B]">
                {user?.isGuest ? 'Guest Mode (Demo)' : user?.email || 'Local Session'}
              </span>
            </div>
          </div>
        </Card>

        {/* AI Preferences */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B]">AI Preferences</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                Default AI Mode
              </label>
              <select
                value={preferences.defaultMode}
                onChange={(e) => updatePreferences({ defaultMode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl bg-white"
              >
                <option value="auto">Auto (Smart Hybrid)</option>
                <option value="local">Local Only</option>
                <option value="cloud">Cloud</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                Response Language
              </label>
              <select
                value={preferences.responseLanguage}
                onChange={(e) => updatePreferences({ responseLanguage: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl bg-white"
              >
                <option value="auto">Auto (Match my prompt)</option>
                <option value="English">English</option>
                <option value="French">French</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                Response Detail Level
              </label>
              <select
                value={preferences.detailLevel}
                onChange={(e) => updatePreferences({ detailLevel: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl bg-white"
              >
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="detailed">Detailed</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Live Firebase & Hybrid AI Diagnostics */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#1E293B] inline-flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#7C3AED]" />
              Hybrid AI & Firebase Diagnostics
            </h2>
            <Button size="sm" variant="outline" onClick={refreshStatuses}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
            </Button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1E293B] inline-flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#10B981]" /> Local Model (Gemini Nano)
                </span>
                <span className="font-medium text-[#1E293B] uppercase">{localStatus.status}</span>
              </div>
              <p className="text-[#64748B]">{localStatus.reason}</p>
              {localStatus.downloadable && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isInitializingLocal}
                  onClick={async () => {
                    try {
                      await triggerLocalModelDownload();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : String(err), 'error');
                    }
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  {isInitializingLocal
                    ? `Downloading (${downloadProgress ?? 0}%)...`
                    : 'Initialize Local AI'}
                </Button>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1E293B] inline-flex items-center gap-1.5">
                  <Cloud className="w-4 h-4 text-[#2563EB]" /> Cloud Model & App Check
                </span>
                <span className="font-medium text-[#2563EB]">
                  {cloudStatus.ready ? 'READY' : cloudStatus.status.toUpperCase()}
                </span>
              </div>
              <p className="text-[#64748B]">
                Project: <strong>{firebaseStatus.projectId || 'Not configured'}</strong> • Model:{' '}
                <strong>{firebaseStatus.cloudModel}</strong>
              </p>
              <p className="text-[#64748B]">
                App Check: {firebaseStatus.appCheckInitialized ? 'Initialized' : 'Not initialized'}{' '}
                {firebaseStatus.isDebugMode ? '(Localhost Debug Mode ON)' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button size="sm" variant="outline" onClick={handleTestLocal} disabled={Boolean(diagLoading)}>
              <Cpu className="w-3.5 h-3.5 text-[#10B981]" /> Run Real Local AI Test
            </Button>
            <Button size="sm" variant="cloud" onClick={handleTestCloud} disabled={Boolean(diagLoading)}>
              <Cloud className="w-3.5 h-3.5" /> Run Real Cloud AI Test
            </Button>
          </div>

          {diagLoading && (
            <Loader
              label={
                cloudRetry
                  ? `Cloud AI retry ${cloudRetry.retryNumber}/${cloudRetry.maxRetries} in ${(cloudRetry.delayMs / 1000).toFixed(1)}s...`
                  : `Testing real ${diagLoading} inference...`
              }
            />
          )}

          {diagResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                diagResult.ok
                  ? 'bg-[#F8FAFC] border-[#10B981]/40'
                  : 'bg-[#FEF2F2] border-[#EF4444]/30 text-[#991B1B]'
              }`}
            >
              <div className="flex items-center gap-2">
                <AIBadge mode={diagResult.mode} modelName={diagResult.modelName} />
                {diagResult.ok && (
                  <span className="text-[#64748B]">
                    inferenceSource: <code>{diagResult.inferenceSource}</code> • {diagResult.durationMs}ms
                  </span>
                )}
              </div>
              <p className="text-sm text-[#1E293B]">
                {diagResult.ok ? diagResult.text : diagResult.error}
              </p>
            </div>
          )}
        </Card>

        {/* Privacy & Local Data */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B] inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#7C3AED]" /> Privacy & Local Storage
          </h2>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Your uploaded PDFs, extracted chunks, summaries, quizzes, and chat messages are stored locally in your browser&apos;s IndexedDB (note: IndexedDB is local to this device and not encrypted at rest by default). Cloud AI only receives excerpts when you explicitly grant permission.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await storageService.clearChatHistory(userId);
                showToast('Conversation history cleared.', 'info');
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Chat History
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await storageService.clearUserDocuments(userId);
                showToast('Local documents cleared.', 'info');
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Documents
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                await storageService.clearAllLocalUserData(userId);
                showToast('All local data deleted from this device.', 'info');
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete All Local Data
            </Button>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
