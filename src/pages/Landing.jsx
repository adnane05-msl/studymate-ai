import { Link } from 'react-router-dom';
import {
  BookOpen,
  MessageSquareText,
  HelpCircle,
  Layers,
  FileCheck2,
  WifiOff,
  Cpu,
  Cloud,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

const FEATURES = [
  {
    title: 'Smart Summaries',
    desc: 'Extract key notions and formulas from your course PDFs directly on your device.',
    icon: BookOpen,
  },
  {
    title: 'AI Document Assistant',
    desc: 'Ask targeted questions grounded strictly in your uploaded materials with page citations.',
    icon: MessageSquareText,
  },
  {
    title: 'Quiz Generation',
    desc: 'Generate validated interactive MCQs to test comprehension before exams.',
    icon: HelpCircle,
  },
  {
    title: 'Flashcards',
    desc: 'Practice active recall with front/back study cards built from your courses.',
    icon: Layers,
  },
  {
    title: 'Exam Solver',
    desc: 'Get 7-step pedagogical solutions, hints, and method breakdowns for past exams.',
    icon: FileCheck2,
  },
  {
    title: 'Offline Learning',
    desc: 'Keep reviewing stored documents and run on-device AI when internet is unavailable.',
    icon: WifiOff,
  },
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo size="sm" />
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#64748B]">
            <a href="#features" className="hover:text-[#7C3AED]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#7C3AED]">
              How It Works
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link to={user ? '/dashboard' : '/login'}>
              <Button variant="ghost" size="sm">
                {user ? 'Dashboard' : 'Sign In'}
              </Button>
            </Link>
            <Link to={user ? '/assistant' : '/register'}>
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-22 grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EDE9FE] text-[#7C3AED] text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> Learn locally, explore globally.
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#1E293B] leading-tight">
              Your personal AI study companion
            </h1>
            <p className="text-base sm:text-lg text-[#64748B] max-w-xl">
              Study your own documents locally, explore new knowledge with Cloud AI, and prepare smarter for your exams.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to={user ? '/dashboard' : '/login'}>
                <Button size="lg">
                  Get Started <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button size="lg" variant="outline">
                  Explore Features
                </Button>
              </a>
            </div>
          </div>

          <div className="md:col-span-5">
            <Card className="p-6 bg-gradient-to-br from-white to-[#EDE9FE]/50 border-[#A78BFA]/40 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#7C3AED]">Hybrid AI Router</span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#D1FAE5] text-[#065F46]">
                  Local AI First
                </span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#EDE9FE]/70 text-[#1E293B]">
                  “Summarize Chapter 3: Discrete Random Variables.”
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
                  <span className="inline-block font-semibold text-[#065F46]">
                    Local AI — Based on your document
                  </span>
                  <p className="text-[#64748B]">
                    Processed privately on-device with Gemini Nano. Your PDF never leaves your browser.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#EDE9FE]/70 text-[#1E293B]">
                  “Explain continuous random variables (missing chapter).”
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
                  <span className="inline-block font-semibold text-[#1E40AF]">
                    Cloud AI — Exploring beyond your documents
                  </span>
                  <p className="text-[#64748B]">
                    Powered by Gemini Cloud via Firebase AI Logic & App Check.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#1E293B]">
              Everything you need to master your courses
            </h2>
            <p className="text-sm text-[#64748B]">
              Designed for students who care about privacy, clarity, and exam readiness.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ title, desc, icon: Icon }) => (
              <Card key={title} className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-[#1E293B]">{title}</h3>
                <p className="text-sm text-[#64748B]">{desc}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Hybrid AI */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#1E293B]">
              Intelligent Hybrid AI Architecture
            </h2>
            <p className="text-sm text-[#64748B]">
              Local AI helps students learn from the knowledge they already have. Cloud AI helps them explore the knowledge they are missing.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-[#10B981]/30 bg-gradient-to-b from-[#ECFDF5]/60 to-white space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D1FAE5] text-[#065F46] text-xs font-semibold">
                <Cpu className="w-4 h-4" /> Local AI (Gemini Nano)
              </div>
              <ul className="space-y-2 text-sm text-[#1E293B] list-disc ml-5">
                <li>Private document processing on your device</li>
                <li>Document-based learning, summaries & quizzes</li>
                <li>Offline capabilities when supported by your browser</li>
              </ul>
            </Card>
            <Card className="border-[#2563EB]/30 bg-gradient-to-b from-[#DBEAFE]/50 to-white space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DBEAFE] text-[#1E40AF] text-xs font-semibold">
                <Cloud className="w-4 h-4" /> Cloud AI (Gemini Cloud)
              </div>
              <ul className="space-y-2 text-sm text-[#1E293B] list-disc ml-5">
                <li>Extended knowledge for missing chapters</li>
                <li>Advanced reasoning & mathematical derivations</li>
                <li>Complex exam problem solving with explicit user consent</li>
              </ul>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span className="font-semibold text-[#1E293B]">StudyMate AI</span>
          <span>Built for the Firebase #BuildHybridAI Hackathon.</span>
        </div>
      </footer>
    </div>
  );
}
