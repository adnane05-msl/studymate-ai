# StudyMate AI

**Learn locally, explore globally.**

*Built for the Firebase #BuildHybridAI Hackathon.*

---

## Project Overview

StudyMate AI is an intelligent educational web assistant designed to help students master their personal course materials and explore new academic concepts using **Hybrid AI** powered by **Firebase AI Logic**.

Instead of sending every prompt and private document to remote servers, StudyMate AI intelligently routes each request between **Local AI (Gemini Nano via Chrome Built-in Prompt API)** and **Cloud AI (Gemini Cloud via Firebase AI Logic)** based on task intent, document coverage, model availability, and explicit user privacy consent.

## Problem Statement

Students frequently face several obstacles while studying:
- Large volumes of course PDFs and lecture notes that are hard to digest quickly.
- Missing chapters or incomplete explanations in their personal study materials.
- Lack of tailored revision quizzes, summaries, and flashcards.
- Complex practice exercises and past exams requiring step-by-step mathematical reasoning.
- Privacy concerns around uploading personal materials and heavy reliance on constant internet connectivity.

## Proposed Solution

StudyMate AI solves these challenges with a privacy-first hybrid architecture:
> *"Local AI helps students learn from the knowledge they already have. Cloud AI helps them explore the knowledge they are missing."*

- **Document-grounded tasks** (summaries, quizzes, flashcards, and document Q&A) run **locally on-device** with Gemini Nano when available, keeping course files in local IndexedDB.
- **Knowledge-expansion and advanced reasoning tasks** (missing chapters, deeper theoretical explanations, complex exercises, and 7-step exam solving) run on **Cloud AI** via Firebase AI Logic, protected by **Firebase App Check**.
- Whenever private document excerpts would be sent to the Cloud (such as an attached exam or user-approved Cloud fallback), StudyMate AI requires **explicit user consent**.

## Key Features

- **Hybrid AI Assistant (`Auto` / `Local` / `Cloud` modes)**: 3-zone chat interface with conversation history, attached local documents, Markdown + KaTeX math rendering, routing transparency reasons, generation timing, and real `Local AI` / `Cloud AI` badges.
- **Personal Document Library (`My Documents`)**: Client-side PDF (PDF.js) and TXT extraction preserving page numbers, scanned PDF detection, subject tagging, search, and local IndexedDB storage (Dexie.js).
- **Study Space**:
  - **Summaries**: Short, Medium, and Detailed structured course digests with key notions and formulas.
  - **Quizzes**: Interactive 5/10/15-question MCQs validated strictly with Zod schemas, with delayed answer reveal and review mode.
  - **Flashcards**: Active recall cards with flip animation and `I Know` / `Review Again` tracking.
- **Exam Solver**: Import a past exam PDF/TXT or paste an exercise for a structured 7-step pedagogical solution (`Solve Entire Exam`, `Solve Specific Exercise`, `Give Me a Hint`, `Explain the Method`, `Check My Answer`).
- **Dashboard & Settings**: Real recorded statistics, Quick Actions, Live Hybrid AI & Firebase Diagnostics (`ONLY_ON_DEVICE` and `ONLY_IN_CLOUD` verification), and one-click local data deletion.

## Hybrid AI Architecture

The central `hybridRouter` (`src/services/hybridRouter.js`) evaluates:
1. **User-selected mode**: `Auto` (default), `Local` (strictly local, never falls back silently to Cloud), or `Cloud`.
2. **Intent classification**: Deterministic classification into 9 categories (`DOCUMENT_SUMMARY`, `DOCUMENT_QUESTION`, `DOCUMENT_EXPLANATION`, `DOCUMENT_QUIZ`, `DOCUMENT_FLASHCARDS`, `NEW_TOPIC`, `EXTERNAL_KNOWLEDGE`, `ADVANCED_EXERCISE`, `EXAM_SOLVING`).
3. **Local context search**: Accent-insensitive keyword and relevance scoring over chunked local documents.
4. **Availability & connectivity**: Real checks of `window.LanguageModel.availability()`, `navigator.onLine`, and Firebase initialization.
5. **Privacy gate**: Explicit `CloudConsentModal` before transmitting any local document excerpts to Cloud AI.
6. **Verified provenance**: Records `result.response.inferenceSource` (`on_device` vs `in_cloud`) from Firebase AI Logic.

## Local AI vs Cloud AI

| Capability | Local AI (`ONLY_ON_DEVICE`) | Cloud AI (`ONLY_IN_CLOUD`) |
| --- | --- | --- |
| **Model** | Gemini Nano (Chrome Prompt API) | Gemini Cloud (`gemini-3.8-flash` by default) |
| **Primary Use** | Course summaries, Q&A, quizzes, flashcards | Missing chapters, deep reasoning, exam solving |
| **Data Location** | Stays in browser memory / IndexedDB | Sent only with explicit consent |
| **Offline Support** | Yes (once downloaded and cached) | Disabled offline |
| **Protection** | Browser sandbox | Firebase App Check (reCAPTCHA Enterprise) |

## Technology Stack

- **Frontend**: React 19, Vite 8, React Router DOM 7, Tailwind CSS 4, Lucide React
- **AI & Backend Services**: Firebase SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`, `firebase/app-check`, `firebase/ai`)
- **Local Processing & Storage**: `pdfjs-dist` (PDF extraction), `dexie` (IndexedDB), `zod` (JSON validation)
- **Rich Content**: `react-markdown`, `remark-math`, `rehype-katex`, `katex`
- **Testing**: Vitest

## Project Structure

```text
studymate-ai/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── chat/          # ChatHistory, ChatInput, ChatMessage, DocumentAttachment
│   │   ├── common/        # AIBadge, Button, Card, CloudConsentModal, EmptyState, Loader, Logo, MarkdownRenderer, Modal, Toast
│   │   ├── documents/     # DocumentCard, DocumentUploader
│   │   ├── flashcards/    # Flashcard
│   │   ├── layout/        # Header, MainLayout, Sidebar
│   │   └── quizzes/       # QuizQuestion, QuizResults
│   ├── contexts/          # AuthContext, AIContext
│   ├── hooks/             # useDocuments, useOnlineStatus
│   ├── pages/             # Landing, Login, Register, Dashboard, Assistant, Documents, StudySpace, ExamSolver, Settings
│   ├── services/          # firebase, authService, localAIService, cloudAIService, hybridRouter, documentService, storageService
│   ├── tests/             # hybridRouter.test.js, validators.test.js
│   └── utils/             # pdfExtractor, textChunker, documentSearch, promptBuilder, validators, sampleCourse
├── .env.example
├── firebase.json
├── firestore.rules
├── package.json
├── TASKS.md
└── vite.config.js
```

## Prerequisites

- **Node.js** LTS (`v22.14.0+`) and **npm**
- **Google Chrome Desktop** (`v138+` / `v139+` for Gemini Nano / Prompt API)
- **Firebase Account & CLI** (`npm install -g firebase-tools`)

## Installation Guide

```bash
git clone <your-repo-url>
cd StudyMate
npm install
```

## Firebase Configuration

1. Create a project in [Firebase Console](https://console.firebase.google.com/) and register a Web App.
2. Enable **Authentication** (Email/Password, Anonymous for Guest Mode, and optionally Google).
3. Create **Cloud Firestore** in Production Mode and deploy [firestore.rules](firestore.rules).
4. Enable **Firebase AI Logic** with the **Gemini Developer API** provider.
5. Enable **Firebase App Check** with **reCAPTCHA Enterprise** (or v3), register your public site key, and for local development register your localhost Debug Token under **App Check > Apps > Manage debug tokens**.

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your Firebase project values:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_APPCHECK_PROVIDER=enterprise
VITE_FIREBASE_APPCHECK_SITE_KEY=
VITE_FIREBASE_APPCHECK_DEBUG=true
VITE_FIREBASE_CLOUD_MODEL=gemini-3.8-flash
```

> **Security**: Never commit `.env.local`, private API keys, or App Check debug tokens to Git, and set `VITE_FIREBASE_APPCHECK_DEBUG=false` in production builds.

## Local Model Requirements

To run **Gemini Nano** locally inside Google Chrome Desktop:
- **OS**: Windows 10/11, macOS 13+, Linux, or Chromebook Plus
- **Browser**: Chrome Desktop `138+` (`139+` recommended for Firebase Hybrid Inference)
- **Storage**: At least **22 GB** of free space on the Chrome profile drive
- **Hardware**: GPU with **> 4 GB VRAM**, or CPU fallback with **>= 16 GB RAM** and **4+ physical cores**
- Inspection inside Chrome: open `chrome://on-device-internals`

If a device does not meet these requirements, StudyMate AI accurately reports **Local AI Unavailable** and offers Cloud AI **only after explicit user consent**.

## How to Run

```bash
npm run dev
```

Open `http://localhost:5173` in Google Chrome.

## Testing

Run automated unit tests (`hybridRouter` and Zod/file `validators`):

```bash
npm test
```

Run production build verification:

```bash
npm run build
```

## Deployment

1. Set `VITE_FIREBASE_APPCHECK_DEBUG=false` for production.
2. Build the production bundle:
   ```bash
   npm run build
   ```
3. Deploy Firestore rules and Hosting via Firebase CLI:
   ```bash
   firebase login
   firebase deploy --only firestore:rules,hosting
   ```
4. Ensure your Firebase Hosting domain is added to your reCAPTCHA Enterprise allowed domains and Firebase Auth authorized domains.

## Privacy and Security

- Uploaded course PDFs and TXT files are parsed in-browser and stored in local IndexedDB (note: browser IndexedDB is not encrypted at rest by default).
- Documents are never uploaded automatically to Firebase Storage or Firestore.
- Firestore is strictly restricted by [firestore.rules](firestore.rules) to per-user profiles, preferences, and metadata (`request.auth.uid == userId`).
- Document contents are wrapped as untrusted data to mitigate prompt injection.
- Markdown rendering skips raw HTML execution.

## Known Limitations

- **Scanned / image-only PDFs**: OCR is not included in the MVP; StudyMate AI detects image-only PDFs and displays an explanatory notice.
- **Hardware dependency for Local AI**: Devices with <= 4 GB VRAM and < 4 CPU cores cannot run Gemini Nano locally; StudyMate AI transparently reports this and offers consent-gated Cloud AI.
- **Cold reload offline**: Unless a full PWA service worker cache is added, reloading the page from scratch while offline requires network access; once loaded, local documents and local AI work offline.

---

## Jury Pitch & 3-Minute Demo Script

### Short Jury Description
**StudyMate AI** is a privacy-first hybrid AI study companion built with **Firebase AI Logic** and **App Check**. It keeps students' personal courses local on-device with **Gemini Nano** for summaries, Q&A, and Zod-validated quizzes, while seamlessly escalating missing chapters and complex exam problems to **Gemini Cloud** with explicit user consent.

### 3-Minute Demo Scenario
1. **[0:00–0:30] Problem & Intro**: Open StudyMate AI (`Dashboard`) — highlight the real Local AI & Cloud AI status cards and *“Local AI helps students learn from the knowledge they already have. Cloud AI helps them explore the knowledge they are missing.”*
2. **[0:30–1:10] Local Document Study**: Go to `My Documents`, upload/load `Discrete_Random_Variables_Course.txt` (or a course PDF), note *"Stored locally on your device"*, then ask `AI Assistant` to summarize Chapter 3 — show the green **Local AI** badge (or consent-gated Cloud fallback on non-Nano hardware).
3. **[1:10–1:50] Interactive Quiz**: Switch to `Study Space > Quizzes`, generate a 5-question MCQ from the course, answer questions without spoilers, submit, and show the score & explanations.
4. **[1:50–2:30] Hybrid Escalation**: Return to `AI Assistant`, ask *"Explain continuous random variables, I don't have this chapter"* — show the transition to the blue **Cloud AI** badge (`Cloud AI — This topic is not covered in your documents`).
5. **[2:30–3:00] Exam Solver & Privacy**: Open `Exam Solver`, paste or import a past probability exam, show the **Explicit Cloud Consent Modal**, approve, and display the 7-step KaTeX mathematical solution.

## Hackathon Information

Created for the **Firebase #BuildHybridAI Hackathon** (2026) — MIT License ([LICENSE](LICENSE)).
