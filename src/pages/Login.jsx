import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, UserCheck } from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function Login() {
  const { signInWithEmail, signInWithGoogleAccount, continueAsGuest } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogleAccount();
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = async () => {
    setError('');
    setSubmitting(true);
    try {
      await continueAsGuest();
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enter Guest mode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EDE9FE]/70 via-[#F8FAFC] to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-7 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo size="md" showTagline />
          </div>
          <h1 className="text-xl font-semibold text-[#1E293B] pt-2">Sign in to StudyMate AI</h1>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#EF4444]/30 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            Sign In
          </Button>
        </form>

        <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
          <Button
            variant="outline"
            className="w-full"
            onClick={handleGoogle}
            disabled={submitting}
          >
            Continue with Google
          </Button>
          <Button
            variant="secondary"
            className="w-full"
            onClick={handleGuest}
            disabled={submitting}
          >
            <UserCheck className="w-4 h-4" /> Continue as Guest (Demo Mode)
          </Button>
        </div>

        <p className="text-center text-xs text-[#64748B]">
          New to StudyMate AI?{' '}
          <Link to="/register" className="text-[#7C3AED] font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
