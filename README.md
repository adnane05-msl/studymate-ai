# StudyMate AI

**Learn locally, explore globally.**

_Built for the Firebase #BuildHybridAI Hackathon._

[Live demo](https://studymate-ai-zeta-pink.vercel.app/) · [GitHub repository](https://github.com/adnane05-msl/studymate-ai) · [Demo Video](https://youtu.be/43yKY0L5UnY)

---

## Project Overview

StudyMate AI is an intelligent educational web assistant designed to help students master their personal course materials and explore new academic concepts using **Hybrid AI** powered by **Firebase AI Logic**.

Instead of sending every prompt and private document to remote servers, StudyMate AI intelligently routes each request between **Local AI (Gemini Nano through Firebase AI Logic's on-device integration with Chrome's Prompt API)** and **Cloud AI (Gemini Cloud via Firebase AI Logic)** based on task intent, document coverage, model availability, and explicit user privacy consent.

## Problem Statement

Students frequently face several obstacles while studying:

- Large volumes of course PDFs and lecture notes that are hard to digest quickly.
- Missing chapters or incomplete explanations in their personal study materials.
- Lack of tailored revision quizzes, summaries, and flashcards.
- Complex practice exercises and past exams requiring step-by-step mathematical reasoning.
- Privacy concerns around uploading personal materials and heavy reliance on constant internet connectivity.

## Proposed Solution

StudyMate AI solves these challenges with a privacy-first hybrid architecture:

> _"Local AI helps students learn from the knowledge they already have. Cloud AI helps them explore the knowledge they are missing."_

- **Document-grounded tasks** (summaries, quizzes, flashcards, and document Q&A) use Gemini Nano through Firebase AI Logic's on-device inference mode when the browser and device support it. Course files are kept in local IndexedDB.
- **Knowledge-expansion and advanced reasoning tasks** (missing chapters, deeper theoretical explanations, complex exercises, and structured exam solving) use Cloud AI via Firebase AI Logic.
- Private document excerpts are sent to Cloud AI only after explicit user consent. Prompts without private document content can use Cloud AI without sharing a document.

## Key Features

- **Hybrid AI Assistant (`Auto` / `Local` / `Cloud` modes)**: Chat history, local document attachments, Markdown + KaTeX math rendering, routing explanations, and `Local AI` / `Cloud AI` badges.
- **Personal Document Library (`My Documents`)**: Client-side PDF (PDF.js) and TXT extraction preserving page numbers, scanned PDF detection, subject tagging, search, and local IndexedDB storage (Dexie.js).
- **Study Space**:
  - **Summaries**: Short, Medium, and Detailed structured course digests with key concepts and formulas.
  - **Quizzes**: Request 5/10/15 multiple-choice questions. Zod validates the returned question structure and four-option format; the model may return a different number of questions.
  - **Flashcards**: Active recall cards with flip animation and `I Know` / `Review Again` tracking.
- **Exam Solver**: Import a past exam PDF/TXT or paste an exercise for Cloud-powered solutions, hints, method explanations, or answer checking. Full solutions use a structured seven-section format.
- **Dashboard & Settings**: Recorded local statistics, Quick Actions, Hybrid AI & Firebase diagnostics, and one-click deletion of local user data.

## Hybrid AI Architecture

The central `hybridRouter` (`src/services/hybridRouter.js`) evaluates:

1. **User-selected mode**: `Auto` (default), `Local` (strictly local, never falls back silently to Cloud), or `Cloud`.
2. **Intent classification**: Deterministic classification into 9 categories (`DOCUMENT_SUMMARY`, `DOCUMENT_QUESTION`, `DOCUMENT_EXPLANATION`, `DOCUMENT_QUIZ`, `DOCUMENT_FLASHCARDS`, `NEW_TOPIC`, `EXTERNAL_KNOWLEDGE`, `ADVANCED_EXERCISE`, `EXAM_SOLVING`).
3. **Local context search**: Accent-insensitive keyword and relevance scoring over chunked local documents.
4. **Availability & connectivity**: Checks Chrome's `window.LanguageModel.availability()`, network status, and Firebase initialization.
5. **Privacy gate**: Explicit `CloudConsentModal` before transmitting any local document excerpts to Cloud AI.
6. **Inference provenance**: Uses the inference source reported by Firebase AI Logic when available and records the selected Local or Cloud mode.

## Local AI vs Cloud AI

| Capability          | Local AI (`ONLY_ON_DEVICE`)                | Cloud AI (`ONLY_IN_CLOUD`)                                                                 |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| **Model**           | Gemini Nano (Chrome Prompt API)            | Gemini Cloud (`gemini-3.8-flash` by default)                                               |
| **Primary Use**     | Course summaries, Q&A, quizzes, flashcards | Missing chapters, deep reasoning, exam solving                                             |
| **Document Data**   | Stays in browser memory / IndexedDB        | Private document excerpts are sent only with explicit consent                              |
| **Offline Support** | Yes (once downloaded and cached)           | Disabled offline                                                                           |
| **Protection**      | Browser sandbox                            | Firebase App Check (reCAPTCHA Enterprise or v3; configure and enforce in Firebase Console) |

## Technology Stack

- **Frontend**: React 19, Vite 8, React Router DOM 7, Tailwind CSS 4, Lucide React
- **AI & Backend Services**: Firebase SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`, `firebase/app-check`, `firebase/ai`)
- **Local Processing & Storage**: `pdfjs-dist` (PDF extraction), `dexie` (IndexedDB), `zod` (JSON validation)
- **Rich Content**: `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `katex`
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
│   ├── tests/             # Router, Cloud AI, Markdown, prompt, and validation tests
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
- **Firebase Account**; install the Firebase CLI only if you need to deploy Firestore rules

## Installation Guide

```bash
git clone https://github.com/adnane05-msl/studymate-ai.git
cd studymate-ai
npm ci
```

## Firebase Configuration

1. Create a project in [Firebase Console](https://console.firebase.google.com/) and register a Web App.
2. Enable **Authentication** (Email/Password, Anonymous for Guest Mode, and optionally Google).
3. Create **Cloud Firestore** in Production Mode and deploy [firestore.rules](firestore.rules).
4. Enable **Firebase AI Logic** with the **Gemini Developer API** provider.
5. Configure **Firebase App Check** with **reCAPTCHA Enterprise** (or v3), register your public site key and deployment domains, and enable enforcement in Firebase Console as appropriate. For local development only, register a localhost debug token under **App Check > Apps > Manage debug tokens**.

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

> **Security**: Keep `.env.local` out of Git and never put App Check debug tokens or private credentials in client-side environment variables. `VITE_` values are included in the browser bundle. Firebase Web API keys and reCAPTCHA site keys are public client configuration, not private keys; restrict the API key and configure App Check in Firebase Console. Set `VITE_FIREBASE_APPCHECK_DEBUG=false` in production.

## Local Model Requirements

Gemini Nano requires a supported desktop Chrome version, browser-exposed Prompt API, compatible hardware, and sufficient free disk space. Availability varies by Chrome release and device; Chrome's runtime availability check is authoritative. The app reports the browser's status and supports initialization/download when available.

- Inspect Chrome's on-device model status at `chrome://on-device-internals`.
- Firebase Web App configuration is required because local inference is invoked through Firebase AI Logic's `ONLY_ON_DEVICE` mode.
- First-time model download/initialization and generation speed depend on the device, available resources, browser version, and response length. Gemini Nano performance can vary substantially between devices and runs.

If a device does not meet these requirements, StudyMate AI accurately reports **Local AI Unavailable** and offers Cloud AI **only after explicit user consent**.

## How to Run

```bash
npm run dev
```

Open `http://localhost:5173` in Google Chrome.

## Testing

Run the Vitest unit tests for routing, Cloud AI quota/retries, prompt building, Markdown rendering, and validation:

```bash
npm test
```

Run lint and production build checks:

```bash
npm run lint
npm run build
```

## Deployment

Deploy the frontend to Vercel and configure Firebase services separately:

1. Import the GitHub repository into Vercel.
2. Use the Vite defaults, or set the following project settings:
   - Install command: `npm ci`
   - Build command: `npm run build`
   - Output directory: `dist`
3. Add the variables from `.env.example` in Vercel **Project Settings > Environment Variables**. Use the appropriate values for Production (and Preview if needed), and set `VITE_FIREBASE_APPCHECK_DEBUG=false`. Do not add an App Check debug token to Vercel.
4. Add the deployed Vercel domain to Firebase Authentication's authorized domains and to the configured reCAPTCHA/App Check allowed domains.
5. Deploy Firestore rules separately when they change:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules
   ```

The root [vercel.json](vercel.json) rewrites all paths to `/index.html`. This lets the client-side React Router handle direct navigation and page refreshes on nested routes; it does not configure the build command or deploy Firebase services.

## Privacy and Security

- Uploaded course PDFs and TXT files are parsed in-browser and stored in local IndexedDB (note: browser IndexedDB is not encrypted at rest by default).
- Documents are never uploaded automatically to Firebase Storage or Firestore.
- Firestore access is restricted by [firestore.rules](firestore.rules) to authenticated users' own records. App Check protection also depends on the Firebase Console configuration and enforcement settings.
- Document contents are wrapped as untrusted data to mitigate prompt injection.
- Markdown rendering skips raw HTML execution.

## Known Limitations

- **Scanned / image-only PDFs**: OCR is not included in the MVP; StudyMate AI detects image-only PDFs and displays an explanatory notice.
- **Variable Local AI performance**: Gemini Nano availability, first-time setup, and generation speed depend on Chrome, device hardware/resources, and response length. Local generation may be slow on some supported devices; there is no fixed latency guarantee.
- **Cloud AI quotas**: The current Cloud model quota is 5 requests per minute (RPM), 250,000 tokens per minute (TPM), and 20 requests per day (RPD), subject to the Firebase/Google project quota and changes by the provider. The app applies best-effort client-side limits of 5 requests per minute and 20 per 24-hour window; these are not a project-wide quota guarantee. TPM enforcement is handled by the service.
- **Document coverage and chat context**: Study Space summary and quiz prompts use up to 7,000 characters from the beginning of a document, while Assistant retrieval selects up to five relevant chunks. Long documents may therefore be only partially represented. Chat history is saved locally, but previous turns are not currently included in the Assistant's model prompt.
- **Production Cloud verification**: The production Cloud AI flow still needs to be retested after the Cloud quota renews. Use the Settings Cloud AI test and verify a consented document flow after quota availability is restored.
- **Cold reload offline**: Unless a full PWA service worker cache is added, reloading the page from scratch while offline requires network access; once loaded, local documents and local AI work offline.

---

## Jury Pitch & 3-Minute Demo Script

### Short Jury Description

**StudyMate AI** is a privacy-first hybrid AI study companion built with **Firebase AI Logic** and configurable **App Check**. It keeps students' personal courses in local browser storage and uses **Gemini Nano** for on-device study tasks when supported, while routing missing chapters and complex exam problems to **Gemini Cloud**. Private document excerpts are shared only after explicit consent.

### 3-Minute Demo Scenario

1. **[0:00–0:30] Problem & Intro**: Open StudyMate AI (`Dashboard`) — highlight the real Local AI & Cloud AI status cards and _“Local AI helps students learn from the knowledge they already have. Cloud AI helps them explore the knowledge they are missing.”_
2. **[0:30–1:10] Local Document Study**: Go to `My Documents`, upload/load `Discrete_Random_Variables_Course.txt` (or a course PDF), note _"Stored locally on your device"_, then ask `AI Assistant` to summarize Chapter 3 — show the green **Local AI** badge (or consent-gated Cloud fallback on non-Nano hardware).
3. **[1:10–1:50] Interactive Quiz**: Switch to `Study Space > Quizzes`, generate a 5-question MCQ from the course, answer questions without spoilers, submit, and show the score & explanations.
4. **[1:50–2:30] Hybrid Escalation**: Return to `AI Assistant`, ask _"Explain continuous random variables, I don't have this chapter"_ — show the transition to the blue **Cloud AI** badge (`Cloud AI — This topic is not covered in your documents`).
5. **[2:30–3:00] Exam Solver & Privacy**: Open `Exam Solver`, paste or import a past probability exam, show the **Explicit Cloud Consent Modal**, approve, and display the 7-step KaTeX mathematical solution.

## Hackathon Information

Created for the **Firebase #BuildHybridAI Hackathon** (2026) — MIT License ([LICENSE](LICENSE)).

- **Live demo**: [studymate-ai-zeta-pink.vercel.app](https://studymate-ai-zeta-pink.vercel.app/)
- **Source code**: [adnane05-msl/studymate-ai](https://github.com/adnane05-msl/studymate-ai)
