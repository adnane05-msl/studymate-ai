import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { importLocalDocument } from '../services/documentService.js';
import { storageService } from '../services/storageService.js';

export function useDocuments() {
  const { user } = useAuth();
  const userId = user?.uid || 'local-guest';
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await storageService.getDocuments(userId);
      setDocuments(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refreshDocuments();
  }, [refreshDocuments]);

  const uploadDocument = useCallback(
    async (file, subject = 'General') => {
      const doc = await importLocalDocument({ file, userId, subject });
      await refreshDocuments();
      return doc;
    },
    [userId, refreshDocuments]
  );

  const renameDocument = useCallback(
    async (id, name, subject) => {
      await storageService.renameDocument(id, name, subject);
      await refreshDocuments();
    },
    [refreshDocuments]
  );

  const deleteDocument = useCallback(
    async (id) => {
      await storageService.deleteDocument(id);
      await refreshDocuments();
    },
    [refreshDocuments]
  );

  return {
    documents,
    loading,
    error,
    refreshDocuments,
    uploadDocument,
    renameDocument,
    deleteDocument,
  };
}
