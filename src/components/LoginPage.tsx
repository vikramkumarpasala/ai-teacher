import React, { useState } from 'react';
import { 
  Sparkles, 
  Mail, 
  Lock, 
  User, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  LogOut, 
  LayoutDashboard, 
  Flame, 
  Trophy, 
  Zap, 
  Eye, 
  EyeOff,
  Compass,
  Brain
} from 'lucide-react';
import { UserProfile } from '../types';
import { sound } from '../utils/sound';

interface LoginPageProps {
  profile: UserProfile | null;
  onLoginGoogle: () => Promise<any>;
  onLoginEmail: (email: string, pass: string) => Promise<any>;
  onSignupEmail: (email: string, pass: string, name: string) => Promise<any>;
  onLogout: () => Promise<void>;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onNavigateToDashboard: () => void;
  authError: string | null;
  onClearError: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  profile,
  onLoginGoogle,
  onLoginEmail,
  onSignupEmail,
  onLogout,
  onUpdateProfile,
  onNavigateToDashboard,
  authError,
  onClearError
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localSuccessMsg, setLocalSuccessMsg] = useState<string | null>(null);
  
  // Profile editing state when logged in
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState(profile?.displayName || '');

  const isGuest = !profile?.email || profile?.isAnonymous;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    setLocalSuccessMsg(null);

    if (!email || !password) return;
    if (authMode === 'signup' && password.length < 6) {
      return;
    }

    setIsSubmitting(true);
    sound.playClick();

    try {
      if (authMode === 'signin') {
        await onLoginEmail(email, password);
        sound.playCorrect();
        setLocalSuccessMsg('Successfully signed in! Redirecting to Dashboard...');
        setTimeout(() => {
          onNavigateToDashboard();
        }, 800);
      } else {
        await onSignupEmail(email, password, displayName || 'Scholar');
        sound.playStreakBonus();
        setLocalSuccessMsg('Account created successfully! Welcome to EduFlow AI.');
        setTimeout(() => {
          onNavigateToDashboard();
        }, 800);
      }
    } catch (err: any) {
      sound.playIncorrect();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    onClearError();
    setLocalSuccessMsg(null);
    setIsSubmitting(true);
    sound.playClick();

    try {
      await onLoginGoogle();
      sound.playCorrect();
      setLocalSuccessMsg('Connected with Google! Redirecting...');
      setTimeout(() => {
        onNavigateToDashboard();
      }, 700);
    } catch (err) {
      sound.playIncorrect();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveDisplayName = async () => {
    if (!editNameValue.trim()) return;
    try {
      await onUpdateProfile({ displayName: editNameValue.trim() });
      setIsEditingName(false);
      sound.playCorrect();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-8 animate-fadeIn">
      {/* Top Header Card */}
      <div className="text-center space-y-3 max-w-xl mx-auto">
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Firebase Authentication & Cloud Sync</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          {profile && !isGuest ? 'Your Scholar Account' : 'Welcome to EduFlow AI'}
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          {profile && !isGuest
            ? 'Your learning streak, SuperMemo SM-2 flashcard intervals, and custom roadmaps are securely synced to your cloud account.'
            : 'Sign in to preserve your learning progress, Socratic inquiries, and mastery badges across all your devices.'}
        </p>
      </div>

      {/* Main Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left / Center: Main Auth Form or Account Summary */}
        <div className={profile && !isGuest ? 'lg:col-span-8 mx-auto w-full' : 'lg:col-span-7'}>
          {profile && !isGuest ? (
            /* Logged-In Account Management View */
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-6">
              <div className="flex items-center justify-between pb-6 border-b border-white/5">
                <div className="flex items-center space-x-4">
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      className="w-16 h-16 rounded-2xl ring-2 ring-cyan-400/50 shadow-[0_0_15px_rgba(34,211,238,0.3)] object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-500/40 flex items-center justify-center text-2xl font-bold text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.2)]">
                      {profile.displayName?.charAt(0) || 'S'}
                    </div>
                  )}

                  <div>
                    {isEditingName ? (
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          value={editNameValue}
                          onChange={(e) => setEditNameValue(e.target.value)}
                          className="bg-slate-900 border border-cyan-500/50 rounded-xl px-3 py-1 text-sm text-white focus:outline-none focus:ring-1 focus:ring-cyan-400"
                          placeholder="Your Name"
                        />
                        <button
                          onClick={handleSaveDisplayName}
                          className="px-3 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setIsEditingName(false)}
                          className="px-2 py-1 text-xs text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <h2 className="text-lg font-bold text-white">{profile.displayName}</h2>
                        <button
                          onClick={() => {
                            setEditNameValue(profile.displayName);
                            setIsEditingName(true);
                          }}
                          className="text-[11px] text-cyan-400 hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                    <p className="text-xs text-slate-400 font-mono">{profile.email}</p>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>CLOUD SYNC ACTIVE</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-extrabold text-cyan-400 font-mono">
                    Lvl {profile.level}
                  </div>
                  <div className="text-[11px] text-slate-400">Scholar Rank</div>
                </div>
              </div>

              {/* Stats Overview Grid */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 text-center">
                  <div className="flex items-center justify-center space-x-1 text-orange-400 mb-1">
                    <Flame className="w-4 h-4" />
                    <span className="text-lg font-bold font-mono">{profile.streakDays}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Day Streak</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 text-center">
                  <div className="flex items-center justify-center space-x-1 text-cyan-400 mb-1">
                    <Zap className="w-4 h-4" />
                    <span className="text-lg font-bold font-mono">{profile.xp}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Total XP</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 text-center">
                  <div className="flex items-center justify-center space-x-1 text-amber-400 mb-1">
                    <Trophy className="w-4 h-4" />
                    <span className="text-lg font-bold font-mono">
                      {profile.badges?.filter(b => b.unlockedAt).length || 1}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">Badges</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  id="go-to-dashboard-btn"
                  onClick={() => {
                    sound.playClick();
                    onNavigateToDashboard();
                  }}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/25 flex items-center justify-center space-x-2 transition-all cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Open Learning Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={async () => {
                    sound.playClick();
                    await onLogout();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-rose-300 font-semibold text-xs flex items-center justify-center space-x-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out of Account</span>
                </button>
              </div>
            </div>
          ) : (
            /* Authentication Form (Sign In & Sign Up Tabs) */
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-6">
              {/* Tab Selector */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-950/80 border border-white/5">
                <button
                  type="button"
                  id="tab-signin-btn"
                  onClick={() => {
                    sound.playClick();
                    setAuthMode('signin');
                    onClearError();
                  }}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    authMode === 'signin'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  id="tab-signup-btn"
                  onClick={() => {
                    sound.playClick();
                    setAuthMode('signup');
                    onClearError();
                  }}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {/* Google 1-Click Sign-In */}
              <button
                type="button"
                id="google-signin-btn"
                onClick={handleGoogleAuth}
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center space-x-3 shadow-lg transition-all cursor-pointer hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Or Divider */}
              <div className="flex items-center space-x-3 text-xs text-slate-500">
                <div className="flex-1 h-px bg-white/10" />
                <span className="uppercase tracking-widest text-[10px]">or use email</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              {/* Status / Error Messages */}
              {authError && (
                <div className="p-3.5 bg-rose-950/40 border border-rose-500/30 rounded-2xl text-xs text-rose-300 flex items-start space-x-2.5 animate-fadeIn">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{authError}</span>
                </div>
              )}

              {localSuccessMsg && (
                <div className="p-3.5 bg-cyan-950/40 border border-cyan-500/30 rounded-2xl text-xs text-cyan-300 flex items-center space-x-2.5 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{localSuccessMsg}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Full Name / Scholar Alias
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Marie Curie"
                        className="w-full bg-slate-950/80 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="scholar@example.com"
                      className="w-full bg-slate-950/80 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Password {authMode === 'signup' && <span className="text-slate-500 font-normal">(min 6 characters)</span>}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950/80 border border-white/10 rounded-2xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/25 flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50 mt-2"
                >
                  <span>{authMode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Guest Access Link */}
              <div className="pt-2 text-center border-t border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onNavigateToDashboard();
                  }}
                  className="text-xs text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Continue exploring as guest →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Educational Feature Highlights */}
        {(!profile || isGuest) && (
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                <span>Why create an account?</span>
              </h3>

              <div className="space-y-3">
                <div className="flex items-start space-x-3 p-3 rounded-2xl bg-slate-950/40 border border-white/5">
                  <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0">
                    <Brain className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">SuperMemo SM-2 Spaced Intervals</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      Never forget key concepts. Algorithmic review dates are computed and synced to your profile.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3 p-3 rounded-2xl bg-slate-950/40 border border-white/5">
                  <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 shrink-0">
                    <Compass className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">Custom Curriculums & Paths</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      Build syllabus trees and save module progress safely across all sessions.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3 p-3 rounded-2xl bg-slate-950/40 border border-white/5">
                  <div className="p-2 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 shrink-0">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">Daily Streaks & Freeze Tokens</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      Earn XP, unlock mastery badges, and protect your streak with freeze shields.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
