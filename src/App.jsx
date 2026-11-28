import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { AIProvider } from './contexts/AIContext.jsx';
import { ToastProvider } from './components/common/Toast.jsx';
import { Loader } from './components/common/Loader.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Assistant from './pages/Assistant.jsx';
import Documents from './pages/Documents.jsx';
import StudySpace from './pages/StudySpace.jsx';
import ExamSolver from './pages/ExamSolver.jsx';
import Settings from './pages/Settings.jsx';

function AppRoute({ children }) {
  const { user, loading, continueAsGuest } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <Loader label="Initializing StudyMate AI..." />
      </div>
    );
  }

  // Allow immediate demo access without blocking the student behind an auth wall.
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1E293B]">Welcome to StudyMate AI</h2>
          <p className="text-xs text-[#64748B]">
            Sign in with your account or enter Guest Mode immediately to start studying.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={continueAsGuest}
              className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-sm font-medium hover:bg-[#6D28D9] cursor-pointer"
            >
              Continue as Guest
            </button>
            <a
              href="/login"
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Sign In / Register
            </a>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AIProvider>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/dashboard"
                element={
                  <AppRoute>
                    <Dashboard />
                  </AppRoute>
                }
              />
              <Route
                path="/assistant"
                element={
                  <AppRoute>
                    <Assistant />
                  </AppRoute>
                }
              />
              <Route
                path="/documents"
                element={
                  <AppRoute>
                    <Documents />
                  </AppRoute>
                }
              />
              <Route
                path="/study-space"
                element={
                  <AppRoute>
                    <StudySpace />
                  </AppRoute>
                }
              />
              <Route
                path="/exam-solver"
                element={
                  <AppRoute>
                    <ExamSolver />
                  </AppRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <AppRoute>
                    <Settings />
                  </AppRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AIProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
