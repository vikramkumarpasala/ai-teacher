import React, { useState } from 'react';
import { 
  Menu,
  LayoutDashboard,
  Calendar,
  Flame, 
  Sparkles, 
  Brain, 
  Zap, 
  Compass, 
  Trophy, 
  Volume2, 
  VolumeX, 
  User as UserIcon,
  BookOpen,
  LogIn,
  CheckCircle2, 
  Clock,
  FileCheck2,
  Wand2
} from 'lucide-react';
import { LearningMode, UserProfile } from '../types';
import { sound } from '../utils/sound';
import { SidebarDrawer } from './SidebarDrawer';

interface NavbarProps {
  currentMode: LearningMode;
  onSelectMode: (mode: LearningMode) => void;
  profile: UserProfile | null;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentMode,
  onSelectMode,
  profile,
  onOpenAuth,
}) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(sound.getMuted());

  const handleMuteToggle = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
    if (!muted) sound.playClick();
  };

  const isGuest = !profile?.email || profile?.isAnonymous;

  const navItems: { mode: LearningMode; label: string; icon: React.ReactNode; tag?: string }[] = [
    { mode: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-cyan-400" /> },
    { mode: 'planner', label: 'Study Plan', icon: <Calendar className="w-4 h-4 text-emerald-400" />, tag: 'NEW' },
    { mode: 'practice', label: 'Practice AI', icon: <Wand2 className="w-4 h-4 text-indigo-400" />, tag: 'DRILL' },
    { mode: 'socratic', label: 'AI Tutor', icon: <Sparkles className="w-4 h-4 text-cyan-400" />, tag: 'AI' },
    { mode: 'recall', label: 'Active Recall', icon: <Brain className="w-4 h-4 text-blue-400" />, tag: 'SM-2' },
    { mode: 'quiz', label: 'Adaptive Arena', icon: <Zap className="w-4 h-4 text-indigo-400" /> },
    { mode: 'exam', label: 'Exam Mode', icon: <FileCheck2 className="w-4 h-4 text-purple-400" />, tag: 'MOCK' },
    { mode: 'paths', label: 'Curriculum Studio', icon: <Compass className="w-4 h-4 text-pink-400" /> },
    { mode: 'profile', label: 'Streak & Hub', icon: <Trophy className="w-4 h-4 text-amber-400" /> },
  ];

  const dailyPercent = profile 
    ? Math.min(100, Math.round((profile.todayMinutesStudied / (profile.dailyGoalMinutes || 15)) * 100))
    : 0;

  const currentModeTitle = navItems.find(i => i.mode === currentMode)?.label || (currentMode === 'login' ? 'Scholar Account' : 'Dashboard');

  return (
    <>
      {/* Left Sidebar Drawer that opens on clicking Menu / 3-lines */}
      <SidebarDrawer
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        currentMode={currentMode}
        onSelectMode={(mode) => {
          onSelectMode(mode);
          setIsSidebarOpen(false);
        }}
        profile={profile}
        isMuted={isMuted}
        onToggleMute={handleMuteToggle}
      />

      <header className="sticky top-0 z-40 bg-slate-950/70 backdrop-blur-xl border-b border-white/5 text-slate-200 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-4">
            {/* Left Side: 3-Lines Menu Button + Brand Logo + Nav Items */}
            <div className="flex items-center space-x-3 sm:space-x-4 lg:space-x-6 shrink-0">
              {/* 3-Lines / Hamburger Menu Button */}
              <button
                id="open-menu-drawer-btn"
                onClick={() => {
                  sound.playClick();
                  setIsSidebarOpen(true);
                }}
                className="flex items-center space-x-2 px-3 py-2 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-cyan-500/40 text-slate-200 hover:text-white transition-all cursor-pointer shadow-sm group active:scale-95"
                title="Open Left Navigation Menu (3 lines)"
              >
                <Menu className="w-5 h-5 text-cyan-400 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-bold font-mono tracking-wide hidden sm:inline text-slate-300 group-hover:text-cyan-300">
                  MENU
                </span>
              </button>

              {/* Brand Logo */}
              <div 
                className="flex items-center space-x-3 cursor-pointer select-none" 
                onClick={() => {
                  sound.playClick();
                  onSelectMode('dashboard');
                }}
              >
                <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20 text-white font-bold text-xl shrink-0 hover:scale-105 transition-transform">
                  <span>E</span>
                </div>
                <div className="hidden xl:block">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-xl font-bold tracking-tight text-white">
                      EduFlow <span className="text-cyan-400">AI</span>
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-medium">
                    Cognitive AI Learning
                  </p>
                </div>
                <div className="block xl:hidden">
                  <span className="text-lg font-bold tracking-tight text-white">
                    EduFlow <span className="text-cyan-400">AI</span>
                  </span>
                </div>
              </div>

              {/* Left-Aligned Quick Navigation Tabs */}
              <nav className="hidden lg:flex items-center space-x-1 bg-white/[0.03] p-1.5 rounded-2xl border border-white/10 backdrop-blur-md">
                {navItems.map((item) => {
                  const active = currentMode === item.mode;
                  return (
                    <button
                      key={item.mode}
                      id={`nav-btn-${item.mode}`}
                      onClick={() => {
                        sound.playClick();
                        onSelectMode(item.mode);
                      }}
                      className={`relative flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
                        active
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-[0_0_12px_rgba(34,211,238,0.15)] font-bold'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                      {item.tag && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hidden xl:inline">
                          {item.tag}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Right Status Widgets */}
            <div className="flex items-center space-x-3 sm:space-x-4 shrink-0">
              {/* Daily Goal Mini Progress */}
              <div 
                onClick={() => {
                  sound.playClick();
                  onSelectMode('profile');
                }}
                title={`Daily Goal: ${profile?.todayMinutesStudied || 0}/${profile?.dailyGoalMinutes || 15} mins`}
                className="hidden xl:flex items-center space-x-2.5 px-3 py-2 rounded-full bg-white/[0.03] border border-white/10 text-xs cursor-pointer hover:border-cyan-500/40 transition-colors"
              >
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div 
                    className="bg-cyan-400 h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(34,211,238,0.6)]" 
                    style={{ width: `${dailyPercent}%` }} 
                  />
                </div>
                <span className="text-[11px] font-mono text-slate-300">{dailyPercent}%</span>
              </div>

              {/* Streak Pill */}
              <div 
                onClick={() => {
                  sound.playClick();
                  onSelectMode('profile');
                }}
                className="flex items-center gap-2 bg-orange-500/10 px-3.5 sm:px-4 py-2 rounded-full border border-orange-500/20 text-orange-400 text-xs font-bold shadow-sm cursor-pointer hover:scale-105 transition-transform"
                title={`${profile?.streakDays || 1} Day Streak!`}
              >
                <Flame className="w-4 h-4 text-orange-500 fill-orange-500 animate-bounce" />
                <span className="font-mono text-xs tracking-wider uppercase">
                  {profile?.streakDays || 1} DAY STREAK
                </span>
              </div>

              {/* Sound Mute Toggle */}
              <button
                id="sound-toggle-btn"
                onClick={handleMuteToggle}
                className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-slate-400 hover:text-white hover:border-white/20 transition-colors cursor-pointer"
                title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
              </button>

              {/* Login / Profile Button */}
              <div className="flex items-center gap-3 border-l border-white/10 pl-3 sm:pl-4">
                {isGuest ? (
                  <button
                    id="nav-login-btn"
                    onClick={() => {
                      sound.playClick();
                      onSelectMode('login');
                    }}
                    className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      currentMode === 'login'
                        ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/30'
                        : 'bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Log In</span>
                  </button>
                ) : (
                  <button
                    id="auth-profile-btn"
                    onClick={() => {
                      sound.playClick();
                      onSelectMode('login');
                    }}
                    className="flex items-center gap-3 hover:opacity-90 transition-opacity text-left cursor-pointer"
                    title="View Account & Cloud Sync Status"
                  >
                    <div className="hidden sm:block text-right">
                      <div className="text-xs font-medium text-white max-w-[110px] truncate">
                        {profile?.displayName || 'Scholar'}
                      </div>
                      <div className="text-[10px] font-mono text-cyan-400">
                        Level {profile?.level || 1} Scholar
                      </div>
                    </div>

                    <div className="w-10 h-10 rounded-full border-2 border-cyan-500/50 p-0.5 shadow-[0_0_8px_rgba(34,211,238,0.3)]">
                      {profile?.photoURL ? (
                        <img 
                          src={profile.photoURL} 
                          alt={profile.displayName} 
                          className="w-full h-full rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-800 rounded-full flex items-center justify-center text-xs font-bold text-cyan-300">
                          {profile?.displayName?.charAt(0) || 'E'}
                        </div>
                      )}
                    </div>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>
    </>
  );
};
