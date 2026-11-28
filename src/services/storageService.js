import Dexie from 'dexie';

/**
 * Local IndexedDB database powered by Dexie.js.
 * Note: IndexedDB stores user documents locally on this device and is not encrypted by default.
 */
export const db = new Dexie('StudyMateAIDB');

db.version(1).stores({
  documents: '++id, userId, name, type, subject, createdAt',
  documentChunks: '++id, userId, documentId, pageNumber, chunkIndex',
  conversations: '++id, userId, title, updatedAt, createdAt',
  messages: '++id, userId, conversationId, role, createdAt',
  summaries: '++id, userId, documentId, length, createdAt',
  quizzes: '++id, userId, documentId, difficulty, createdAt',
  flashcards: '++id, userId, documentId, status, createdAt',
  activities: '++id, userId, type, createdAt',
});

export const storageService = {
  // --- Documents ---
  async addDocument(doc, chunks = []) {
    return db.transaction('rw', db.documents, db.documentChunks, async () => {
      const documentId = await db.documents.add({
        ...doc,
        createdAt: doc.createdAt || new Date().toISOString(),
      });
      if (chunks.length > 0) {
        await db.documentChunks.bulkAdd(
          chunks.map((chunk) => ({
            ...chunk,
            userId: doc.userId,
            documentId,
          }))
        );
      }
      return documentId;
    });
  },

  async getDocuments(userId) {
    return db.documents
      .where('userId')
      .equals(userId)
      .reverse()
      .sortBy('createdAt');
  },

  async getDocumentById(id) {
    return db.documents.get(id);
  },

  async renameDocument(id, name, subject) {
    const patch = { name };
    if (subject !== undefined) patch.subject = subject;
    return db.documents.update(id, patch);
  },

  async deleteDocument(id) {
    return db.transaction(
      'rw',
      db.documents,
      db.documentChunks,
      db.summaries,
      db.quizzes,
      db.flashcards,
      async () => {
        await db.documentChunks.where('documentId').equals(id).delete();
        await db.summaries.where('documentId').equals(id).delete();
        await db.quizzes.where('documentId').equals(id).delete();
        await db.flashcards.where('documentId').equals(id).delete();
        await db.documents.delete(id);
      }
    );
  },

  async getChunksForDocuments(documentIds = []) {
    if (!documentIds.length) return [];
    const chunks = await db.documentChunks
      .where('documentId')
      .anyOf(documentIds)
      .toArray();
    return chunks.sort((a, b) => a.documentId - b.documentId || a.chunkIndex - b.chunkIndex);
  },

  // --- Conversations & Messages ---
  async createConversation({ userId, title = 'New Study Chat', documentIds = [] }) {
    const now = new Date().toISOString();
    const id = await db.conversations.add({
      userId,
      title,
      documentIds,
      createdAt: now,
      updatedAt: now,
    });
    return db.conversations.get(id);
  },

  async getConversations(userId) {
    return db.conversations
      .where('userId')
      .equals(userId)
      .reverse()
      .sortBy('updatedAt');
  },

  async updateConversation(id, patch) {
    return db.conversations.update(id, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteConversation(id) {
    return db.transaction('rw', db.conversations, db.messages, async () => {
      await db.messages.where('conversationId').equals(id).delete();
      await db.conversations.delete(id);
    });
  },

  async addMessage(message) {
    const now = message.createdAt || new Date().toISOString();
    const id = await db.messages.add({
      ...message,
      createdAt: now,
    });
    if (message.conversationId) {
      await db.conversations.update(message.conversationId, { updatedAt: now });
    }
    return db.messages.get(id);
  },

  async updateMessage(id, patch) {
    await db.messages.update(id, patch);
    return db.messages.get(id);
  },

  async getMessages(conversationId) {
    return db.messages
      .where('conversationId')
      .equals(conversationId)
      .sortBy('createdAt');
  },

  async clearChatHistory(userId) {
    return db.transaction('rw', db.conversations, db.messages, async () => {
      await db.messages.where('userId').equals(userId).delete();
      await db.conversations.where('userId').equals(userId).delete();
    });
  },

  // --- Summaries, Quizzes, Flashcards, Activities ---
  async saveSummary(summary) {
    return db.summaries.add({
      ...summary,
      createdAt: summary.createdAt || new Date().toISOString(),
    });
  },

  async getSummaries(userId) {
    return db.summaries.where('userId').equals(userId).reverse().sortBy('createdAt');
  },

  async saveQuiz(quiz) {
    return db.quizzes.add({
      ...quiz,
      createdAt: quiz.createdAt || new Date().toISOString(),
    });
  },

  async updateQuizScore(quizId, score) {
    return db.quizzes.update(quizId, { score });
  },

  async getQuizzes(userId) {
    return db.quizzes.where('userId').equals(userId).reverse().sortBy('createdAt');
  },

  async saveFlashcards(cards = []) {
    if (!cards.length) return [];
    return db.flashcards.bulkAdd(
      cards.map((c) => ({
        ...c,
        status: c.status || 'review',
        createdAt: c.createdAt || new Date().toISOString(),
      }))
    );
  },

  async getFlashcards(userId, documentId = null) {
    const all = await db.flashcards.where('userId').equals(userId).toArray();
    return documentId ? all.filter((c) => c.documentId === documentId) : all;
  },

  async updateFlashcardStatus(id, status) {
    return db.flashcards.update(id, { status });
  },

  async logActivity({ userId, type, title, mode = null, details = '' }) {
    return db.activities.add({
      userId,
      type,
      title,
      mode,
      details,
      createdAt: new Date().toISOString(),
    });
  },

  async getRecentActivities(userId, limit = 10) {
    const items = await db.activities
      .where('userId')
      .equals(userId)
      .reverse()
      .sortBy('createdAt');
    return items.slice(0, limit);
  },

  async getLocalStats(userId) {
    const [docCount, quizCount, convCount, activities] = await Promise.all([
      db.documents.where('userId').equals(userId).count(),
      db.quizzes.where('userId').equals(userId).count(),
      db.conversations.where('userId').equals(userId).count(),
      db.activities.where('userId').equals(userId).toArray(),
    ]);
    const examCount = activities.filter((a) => a.type === 'exam_solved').length;
    return {
      uploadedDocuments: docCount,
      generatedQuizzes: quizCount,
      studySessions: convCount,
      examsSolved: examCount,
    };
  },

  async clearUserDocuments(userId) {
    return db.transaction(
      'rw',
      db.documents,
      db.documentChunks,
      db.summaries,
      db.quizzes,
      db.flashcards,
      async () => {
        await db.documentChunks.where('userId').equals(userId).delete();
        await db.summaries.where('userId').equals(userId).delete();
        await db.quizzes.where('userId').equals(userId).delete();
        await db.flashcards.where('userId').equals(userId).delete();
        await db.documents.where('userId').equals(userId).delete();
      }
    );
  },

  async clearAllLocalUserData(userId) {
    return db.transaction(
      'rw',
      [
        db.documents,
        db.documentChunks,
        db.conversations,
        db.messages,
        db.summaries,
        db.quizzes,
        db.flashcards,
        db.activities,
      ],
      async () => {
        await db.documentChunks.where('userId').equals(userId).delete();
        await db.summaries.where('userId').equals(userId).delete();
        await db.quizzes.where('userId').equals(userId).delete();
        await db.flashcards.where('userId').equals(userId).delete();
        await db.documents.where('userId').equals(userId).delete();
        await db.messages.where('userId').equals(userId).delete();
        await db.conversations.where('userId').equals(userId).delete();
        await db.activities.where('userId').equals(userId).delete();
      }
    );
  },
};
