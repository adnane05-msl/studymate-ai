# StudyMate AI — Tasks Tracker

> Built for the **Firebase #BuildHybridAI Hackathon** — *Learn locally, explore globally.*

## P0 — Mandatory Core (Must-Have)
- [x] **Env Check**: Inspect Windows environment, Node.js, npm, Git, Chrome, and install Firebase CLI
- [x] **Project Init**: Initialize React + Vite + Tailwind CSS + core dependencies, Git, `.gitignore`, `.env.example`, `TASKS.md`, `LICENSE`
- [ ] **Firebase Setup**: `.env.local` & code ready; register App Check Debug Token from Chrome DevTools console in Firebase Console
- [ ] **Hybrid AI Verification**: Run live Local AI (`ONLY_ON_DEVICE`) and Cloud AI (`ONLY_IN_CLOUD`) verification in Chrome
- [x] **Document Pipeline**: PDF.js & TXT extraction, scanned PDF detection, chunking with page numbers, Dexie.js IndexedDB storage, relevance search
- [x] **Hybrid Router (`hybridRouter`)**: 9 intent categories, `Auto` / `Local` / `Cloud` modes, explicit Cloud consent, offline & error handling, real `inferenceSource` tracking
- [x] **AI Assistant Interface**: 3-zone chat, conversation history, Markdown + KaTeX, Local/Cloud badges, routing transparency, Cloud consent modal
- [x] **Study Space (Summaries & Quizzes)**: Local document summaries + interactive MCQ quizzes validated with Zod
- [x] **Exam Solver**: PDF/TXT/paste input, 5 actions, Cloud consent, 7-step pedagogical solution with KaTeX
- [ ] **Automated & Manual Tests**: Vitest unit tests passing (13/13); execute 10 browser test scenarios
- [x] **Documentation & Demo**: Professional `README.md`, 3-minute jury demo scenario, sample study document (`sampleCourse.js`)

## P1 — Complete Experience (After Core Validation)
- [x] **Common Layout**: Responsive `Sidebar`, `Header` (Online/Offline, Local AI status, Avatar), purple/white SaaS theme
- [x] **Dashboard**: Welcome card, real recorded statistics, 6 Quick Actions, Recent Documents, Recent Activity, Hybrid AI Status
- [x] **My Documents Library**: Drag & drop upload, search, subject filter, rename, delete, open, summarize/quiz shortcuts
- [x] **Authentication**: Login, Register, Google Sign-In, Guest mode (Anonymous / Local), Firestore user profile & rules
- [x] **Settings**: Profile, AI preferences, Local/Cloud diagnostics, Privacy controls & local data deletion
- [ ] **Deployment**: Firebase Hosting setup and public deployment (with explicit user authorization)

## P2 — Bonus (If Time Permits)
- [x] **Flashcards**: Interactive flip cards in `Study Space` (`I Know` / `Review Again`)
- [x] **Landing Page**: Public landing page (`Features`, `How It Works`, `Hybrid AI`, `Footer`)
- [ ] **Offline Asset Caching**: Graceful reload behavior when offline
