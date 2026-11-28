import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import {
  checkLocalModelAvailability,
  initializeLocalModel,
} from '../services/localAIService.js';
import { checkCloudModelAvailability } from '../services/cloudAIService.js';
import { getFirebaseStatus } from '../services/firebase.js';

const AIContext = createContext(null);

export function AIProvider({ children }) {
  const isOnline = useOnlineStatus();
  const [localStatus, setLocalStatus] = useState({
    status: 'checking',
    ready: false,
    downloadable: false,
    reason: 'Checking browser support for Gemini Nano...',
    apiPresent: false,
  });
  const [cloudStatus, setCloudStatus] = useState(() => checkCloudModelAvailability());
  const [downloadProgress, setDownloadProgress] = useState(null);
  const [isInitializingLocal, setIsInitializingLocal] = useState(false);

  const refreshStatuses = useCallback(async () => {
    const [localRes] = await Promise.all([checkLocalModelAvailability()]);
    setLocalStatus(localRes);
    setCloudStatus(checkCloudModelAvailability());
    return { local: localRes, cloud: checkCloudModelAvailability() };
  }, []);

  useEffect(() => {
    refreshStatuses();
  }, [refreshStatuses, isOnline]);

  const triggerLocalModelDownload = useCallback(async () => {
    setIsInitializingLocal(true);
    setDownloadProgress(0);
    try {
      const updated = await initializeLocalModel((progress) => {
        setDownloadProgress(Math.round((progress || 0) * 100));
      });
      setLocalStatus(updated);
      return updated;
    } finally {
      setIsInitializingLocal(false);
      setDownloadProgress(null);
    }
  }, []);

  const value = {
    isOnline,
    localStatus,
    cloudStatus,
    firebaseStatus: getFirebaseStatus(),
    downloadProgress,
    isInitializingLocal,
    refreshStatuses,
    triggerLocalModelDownload,
  };

  return <AIContext.Provider value={value}>{children}</AIContext.Provider>;
}

export function useAI() {
  const ctx = useContext(AIContext);
  if (!ctx) throw new Error('useAI must be used within AIProvider');
  return ctx;
}
