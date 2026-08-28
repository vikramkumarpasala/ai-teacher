import React, { useEffect } from 'react';
import { 
  Menu, 
  X, 
  LayoutDashboard, 
  Calendar,
  Sparkles, 
  Brain, 
  Zap, 
  Compass, 
  Trophy, 
  Volume2, 
  VolumeX, 
  LogIn, 
  Flame, 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  ChevronRight, 
  Target,
  BookOpen,
  User as UserIcon,
  LogOut,
  Layers,
  FileCheck2,
  Wand2
} from 'lucide-react';
import { LearningMode, UserProfile } from '../types';
import { sound } from '../utils/sound';

interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentMode: LearningMode;
  onSelectMode: (mode: LearningMode) => void;
  profile: UserProfile | null;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  isOpen,
  onClose,
  currentMode,
  onSelectMode,
  profile,
  isMuted,
  onToggleMute,
}) => {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent body scrolling when drawer is open on mobile
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const isGuest = !profile?.email || profile?.isAnonymous;

  const navItems: { mode: LearningMode; label: string; description: string; icon: React.ReactNode; tag?: string }[] = [
    { 
      mode: 'dashboard', 
      label: 'Dashboard', 
      description: 'Unified cockpit, stats & study queues',
      icon: <LayoutDashboard className="w-5 h-5 text-cyan-400" /> 
    },
    { 
      mode: 'planner', 
      label: 'Personalized Study Plan', 
      description: 'Exam countdowns, weak area blitz & daily time budgets',
      icon: <Calendar className="w-5 h-5 text-emerald-400" />,
      tag: 'NEW'
    },
    { 
      mode: 'practice', 
      label: 'Practice Generator', 
      description: 'Unlimited targeted questions for any topic & difficulty',
      icon: <Wand2 className="w-5 h-5 text-indigo-400" />,
      tag: 'DRILL'
    },
    { 
      mode: 'socratic', 
      label: 'AI Tutor', 
      description: 'Intelligent personalized inquiry & concept discovery',
      icon: <Sparkles className="w-5 h-5 text-cyan-400" />,
      tag: 'AI'
    },
    { 
      mode: 'recall', 
      label: 'Active Recall', 
      description: 'SuperMemo SM-2 algorithmic flashcards',
      icon: <Brain className="w-5 h-5 text-blue-400" />, 
      tag: 'SM-2' 
    },
    { 
      mode: 'quiz', 
      label: 'Adaptive Arena', 
      description: 'Dynamic difficulty & Bloom taxonomy',
      icon: <Zap className="w-5 h-5 text-indigo-400" /> 
    },
    { 
      mode: 'exam', 
      label: 'Exam Simulator', 
      description: 'Timed mock exams, sectional distribution & score reports',
      icon: <FileCheck2 className="w-5 h-5 text-purple-400" />,
      tag: 'MOCK'
    },
    { 
      mode: 'paths', 
      label: 'Curriculum Studio', 
      description: 'AI-structured roadmaps & syllabus trees',
      icon: <Compass className="w-5 h-5 text-pink-400" /> 
    },
    { 
      mode: 'profile', 
      label: 'Streak & Mastery Hub', 
      description: 'Badges, XP rank & streak freeze shop',
      icon: <Trophy className="w-5 h-5 text-amber-400" /> 
    },
    { 
      mode: 'login', 
      label: isGuest ? 'Sign In / Register' : 'Scholar Account', 
      description: isGuest ? 'Sync progress to Cloud Firestore' : 'Manage profile & cloud synchronization',
      icon: isGuest ? <LogIn className="w-5 h-5 text-emerald-400" /> : <UserIcon className="w-5 h-5 text-cyan-400" />,
      tag: isGuest ? 'Sync' : 'Cloud'
    },
  ];

  const dailyMinutes = profile?.todayMinutesStudied || 0;
  const dailyGoal = profile?.dailyGoalMinutes || 15;
  const dailyPercent = Math.min(100, Math.round((dailyMinutes / dailyGoal) * 100));

  const xp = typeof profile?.xp === 'number' ? profile.xp : 150;
  const level = typeof profile?.level === 'number' ? profile.level : 1;
  const streak = typeof profile?.streakDays === 'number' ? profile.streakDays : 1;
  const freezeCount = typeof profile?.streakFreezeCount === 'number' ? profile.streakFreezeCount : 1;

  const currentLevelMinXP = (level - 1) * 200;
  const xpInLevel = Math.max(0, xp - currentLevelMinXP);
  const xpPercent = Math.min(100, Math.round((xpInLevel / 200) * 100));

  return (
    <>
      {/* Backdrop Blur Overlay */}
      <div 
        onClick={() => {
          sound.playClick();
          onClose();
        }}
        className={`fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />

      {/* Slide-out Sidebar Drawer */}
      <aside
        id="app-left-sidebar"
        className={`fixed top-0 bottom-0 left-0 w-80 sm:w-88 max-w-[85vw] bg-slate-950/95 border-r border-white/10 backdrop-blur-2xl shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out transform ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Top Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div 
            onClick={() => {
              sound.playClick();
              onSelectMode('dashboard');
              onClose();
            }}
            className="flex items-center space-x-3 cursor-pointer select-none group"
          >
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/25 text-white font-bold text-xl group-hover:scale-105 transition-transform">
              <span>E</span>
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-lg font-bold tracking-tight text-white">
                  EduFlow <span className="text-cyan-400">AI</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                Cognitive AI Hub
              </p>
            </div>
          </div>

          <button
            id="close-sidebar-btn"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
            title="Close Menu (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
          {/* User Account / Profile Card */}
          <div 
            onClick={() => {
              sound.playClick();
              onSelectMode('login');
              onClose();
            }}
            className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-cyan-500/40 transition-all cursor-pointer space-y-3 group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {profile?.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    className="w-11 h-11 rounded-xl ring-2 ring-cyan-400/40 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-500/40 flex items-center justify-center text-base font-bold text-cyan-300">
                    {profile?.displayName?.charAt(0) || 'S'}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                    {profile?.displayName || (isGuest ? 'Guest Scholar' : 'Scholar')}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono truncate">
                    {profile?.email || 'Local session'}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono font-bold">
                  Lvl {level}
                </span>
              </div>
            </div>

            {/* Level XP Micro Progress */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>Milestone Lvl {level + 1}</span>
                <span>{xpInLevel}/200 XP ({xpPercent}%)</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-cyan-400 to-blue-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${xpPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Quick Metrics Bar (Daily Goal + Streak) */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Streak Box */}
            <div 
              onClick={() => {
                sound.playClick();
                onSelectMode('profile');
                onClose();
              }}
              className="p-3 rounded-2xl bg-orange-500/10 border border-orange-500/20 hover:border-orange-500/40 cursor-pointer transition-all space-y-1"
            >
              <div className="flex items-center justify-between">
                <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
                {freezeCount > 0 && (
                  <span className="text-[9px] font-mono text-cyan-300 px-1 rounded bg-cyan-500/15 border border-cyan-500/30">
                    +{freezeCount} Shield
                  </span>
                )}
              </div>
              <div className="text-sm font-bold text-white font-mono">{streak} Days</div>
              <div className="text-[10px] text-orange-300/80">Active Streak</div>
            </div>

            {/* Daily Goal Box */}
            <div 
              onClick={() => {
                sound.playClick();
                onSelectMode('profile');
                onClose();
              }}
              className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 hover:border-emerald-500/40 cursor-pointer transition-all space-y-1"
            >
              <div className="flex items-center justify-between">
                <Clock className="w-4 h-4 text-emerald-400" />
                <span className="text-[9px] font-mono text-emerald-300 font-bold">{dailyPercent}%</span>
              </div>
              <div className="text-sm font-bold text-white font-mono">{dailyMinutes}/{dailyGoal}m</div>
              <div className="text-[10px] text-emerald-300/80">Daily Target</div>
            </div>
          </div>

          {/* Navigation Section */}
          <div className="space-y-1.5">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
              <span>Learning Modalities</span>
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = currentMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    id={`sidebar-nav-${item.mode}`}
                    onClick={() => {
                      sound.playClick();
                      onSelectMode(item.mode);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl text-left transition-all duration-200 cursor-pointer group ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-[0_0_15px_rgba(34,211,238,0.15)] font-bold'
                        : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className={`p-2 rounded-xl border transition-colors ${
                        active 
                          ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300' 
                          : 'bg-white/5 border-white/10 text-slate-400 group-hover:text-white group-hover:border-white/20'
                      }`}>
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight flex items-center space-x-2">
                          <span className="truncate">{item.label}</span>
                          {item.tag && (
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                              {item.tag}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5 font-normal">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${
                      active ? 'text-cyan-400 translate-x-0.5' : 'text-slate-600 group-hover:text-slate-300 group-hover:translate-x-0.5'
                    }`} />
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Audio & Sound Settings */}
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-white/5 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 rounded-lg bg-white/5 text-slate-400">
                {isMuted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
              </div>
              <div>
                <div className="text-xs font-semibold text-white">Audio Feedback</div>
                <div className="text-[10px] text-slate-400">Sound effects & fanfares</div>
              </div>
            </div>

            <button
              onClick={() => {
                onToggleMute();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                isMuted 
                  ? 'bg-slate-800 text-slate-400 hover:bg-slate-700' 
                  : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
              }`}
            >
              {isMuted ? 'MUTED' : 'ENABLED'}
            </button>
          </div>
        </div>

        {/* Drawer Bottom Status */}
        <div className="p-4 border-t border-white/10 bg-white/[0.01] flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            <span className="font-mono text-[10px]">FIRESTORE SYNC LIVE</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">v2.5.0</span>
        </div>
      </aside>
    </>
  );
};
