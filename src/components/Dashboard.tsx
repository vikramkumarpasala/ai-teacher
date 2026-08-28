import React, { useState, useEffect, useMemo } from 'react';
import { 
  Sparkles, 
  Brain, 
  Zap, 
  Compass, 
  Calendar,
  Flame, 
  Trophy, 
  Target, 
  Clock, 
  ArrowRight, 
  Plus, 
  CheckCircle2, 
  BookOpen, 
  Award, 
  Layers, 
  TrendingUp, 
  Activity, 
  BarChart2, 
  X,
  ShieldCheck,
  ChevronRight,
  Filter,
  Search,
  RotateCcw,
  SlidersHorizontal,
  FolderOpen,
  FileCheck2,
  Timer,
  Wand2,
  AlertTriangle
} from 'lucide-react';
import { UserProfile, Flashcard, LearningPath, SocraticSession, LearningMode, StudyPlan } from '../types';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';
import { 
  SubjectCategory, 
  SUBJECT_METADATA, 
  SUBJECT_PRESETS, 
  classifySubject, 
  getSubjectMetrics 
} from '../utils/subjectClassifier';

interface DashboardProps {
  profile: UserProfile | null;
  onNavigate: (mode: LearningMode) => void;
  onLaunchSocraticTopic?: (topic: string) => void;
  onLaunchPractice?: (topic: string, subtopic?: string, difficulty?: string) => void;
  onAwardXP: (amount: number, minutes?: number) => Promise<any>;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

export const Dashboard: React.FC<DashboardProps> = ({
  profile,
  onNavigate,
  onLaunchSocraticTopic,
  onLaunchPractice,
  onAwardXP,
  onUpdateProfile
}) => {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [recentSessions, setRecentSessions] = useState<SocraticSession[]>([]);
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [newTopicInput, setNewTopicInput] = useState('');
  const [isAddingTopic, setIsAddingTopic] = useState(false);
  const [loading, setLoading] = useState(true);

  // Subject Category Filter State
  const [selectedSubject, setSelectedSubject] = useState<SubjectCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const uid = profile?.uid || 'guest';
  const todayStr = new Date().toISOString().split('T')[0];

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      try {
        const [loadedCards, loadedPaths, loadedSessions, loadedPlans] = await Promise.all([
          storageService.getFlashcards(uid),
          storageService.getLearningPaths(uid),
          storageService.getSocraticSessions(uid),
          storageService.getStudyPlans(uid)
        ]);

        if (isMounted) {
          setCards(loadedCards);
          setPaths(loadedPaths);
          setRecentSessions(loadedSessions);
          setStudyPlans(loadedPlans);
        }
      } catch (err) {
        console.error('Failed to load dashboard statistics:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [uid]);

  // SM-2 Spaced Repetition Due Cards calculation
  const dueCards = cards.filter(card => !card.dueDate || card.dueDate <= todayStr);

  const xp = typeof profile?.xp === 'number' ? profile.xp : 150;
  const level = typeof profile?.level === 'number' ? profile.level : 1;
  const streak = typeof profile?.streakDays === 'number' ? profile.streakDays : 1;
  const freezeCount = typeof profile?.streakFreezeCount === 'number' ? profile.streakFreezeCount : 1;
  const minutesStudied = typeof profile?.todayMinutesStudied === 'number' ? profile.todayMinutesStudied : 0;
  const dailyGoal = profile?.dailyGoalMinutes || 15;

  const currentLevelMinXP = (level - 1) * 200;
  const xpInCurrentLevel = Math.max(0, xp - currentLevelMinXP);
  const xpProgressPercent = Math.min(100, Math.round((xpInCurrentLevel / 200) * 100));
  const dailyGoalPercent = Math.min(100, Math.round((minutesStudied / dailyGoal) * 100));

  const unlockedBadges = profile?.badges?.filter(b => b.unlockedAt) || [];

  // Metrics by Subject
  const subjectMetrics = useMemo(() => {
    return getSubjectMetrics(paths, cards);
  }, [paths, cards]);

  // Filtered Learning Paths
  const filteredPaths = useMemo(() => {
    return paths.filter((path) => {
      // 1. Subject filter
      if (selectedSubject !== 'All') {
        const itemSubject = classifySubject(path);
        if (itemSubject !== selectedSubject) return false;
      }

      // 2. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTopic = path.topic.toLowerCase().includes(q);
        const matchesOverview = (path.overview || '').toLowerCase().includes(q);
        const matchesTags = (path.tags || []).some(t => t.toLowerCase().includes(q));
        const matchesModules = (path.modules || []).some(m => m.title.toLowerCase().includes(q));
        if (!matchesTopic && !matchesOverview && !matchesTags && !matchesModules) {
          return false;
        }
      }

      return true;
    });
  }, [paths, selectedSubject, searchQuery]);

  // Filtered Flashcards
  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      // 1. Subject filter
      if (selectedSubject !== 'All') {
        const itemSubject = classifySubject(card);
        if (itemSubject !== selectedSubject) return false;
      }

      // 2. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTopic = card.topic.toLowerCase().includes(q);
        const matchesFront = card.front.toLowerCase().includes(q);
        const matchesConcept = (card.keyConcept || '').toLowerCase().includes(q);
        if (!matchesTopic && !matchesFront && !matchesConcept) {
          return false;
        }
      }

      return true;
    });
  }, [cards, selectedSubject, searchQuery]);

  const filteredDueCards = useMemo(() => {
    return filteredCards.filter(c => !c.dueDate || c.dueDate <= todayStr);
  }, [filteredCards, todayStr]);

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicInput.trim() || !profile) return;
    const currentTopics = profile.savedTopics || [];
    if (currentTopics.includes(newTopicInput.trim())) {
      setNewTopicInput('');
      setIsAddingTopic(false);
      return;
    }
    const updated = [...currentTopics, newTopicInput.trim()];
    await onUpdateProfile({ savedTopics: updated });
    sound.playCorrect();
    setNewTopicInput('');
    setIsAddingTopic(false);
  };

  const handleRemoveTopic = async (topicToRemove: string) => {
    if (!profile) return;
    const currentTopics = profile.savedTopics || [];
    const updated = currentTopics.filter(t => t !== topicToRemove);
    await onUpdateProfile({ savedTopics: updated });
    sound.playClick();
  };

  const handleSelectSubject = (subject: SubjectCategory) => {
    sound.playClick();
    setSelectedSubject(subject);
  };

  // Time of day greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const activeSubjectMeta = SUBJECT_METADATA[selectedSubject] || SUBJECT_METADATA.All;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-8 animate-fadeIn">
      {/* Top Welcome Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900/90 via-slate-900/95 to-slate-950/90 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        {/* Subtle Background Light */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -z-10" />

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Cognitive AI Learning Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {greeting}, {profile?.displayName || 'Scholar'}!
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-xl leading-relaxed">
              Track your SuperMemo SM-2 spaced repetition queue, active curriculums, and AI tutoring sessions organized by subject disciplines.
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Streak Widget */}
            <div 
              onClick={() => {
                sound.playClick();
                onNavigate('profile');
              }}
              className="flex items-center space-x-3 bg-slate-950/60 border border-orange-500/30 p-3.5 rounded-2xl cursor-pointer hover:border-orange-500/60 transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
                <Flame className="w-5 h-5 fill-orange-500" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center space-x-1">
                  <span>{streak} Days</span>
                  {freezeCount > 0 && <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />}
                </div>
                <div className="text-[10px] text-orange-300/80 font-mono">Streak Active</div>
              </div>
            </div>

            {/* Level & XP Widget */}
            <div 
              onClick={() => {
                sound.playClick();
                onNavigate('profile');
              }}
              className="flex items-center space-x-3 bg-slate-950/60 border border-cyan-500/30 p-3.5 rounded-2xl cursor-pointer hover:border-cyan-500/60 transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">Level {level} Scholar</div>
                <div className="text-[10px] text-cyan-300 font-mono">{xp} Total XP</div>
              </div>
            </div>

            {/* Daily Time Goal */}
            <div 
              onClick={() => {
                sound.playClick();
                onNavigate('profile');
              }}
              className="flex items-center space-x-3 bg-slate-950/60 border border-white/10 p-3.5 rounded-2xl cursor-pointer hover:border-white/20 transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">{minutesStudied} / {dailyGoal}m</div>
                <div className="text-[10px] text-emerald-300 font-mono">{dailyGoalPercent}% Goal</div>
              </div>
            </div>
          </div>
        </div>

        {/* Level Progress Line */}
        <div className="mt-6 pt-5 border-t border-white/5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-300 flex items-center space-x-2">
              <span>Next Rank Milestone: Level {level + 1}</span>
            </span>
            <span className="font-mono text-cyan-400 text-[11px]">
              {xpInCurrentLevel} / 200 XP ({xpProgressPercent}%)
            </span>
          </div>
          <div className="w-full bg-slate-950/60 border border-white/5 rounded-full h-2.5 overflow-hidden p-0.5">
            <div
              className="bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 h-full rounded-full transition-all duration-700 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
              style={{ width: `${xpProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Featured Personalized Study Plan Widget */}
      {studyPlans.length > 0 ? (
        (() => {
          const activePlan = studyPlans[0];
          const daysRemaining = activePlan.examDate
            ? Math.max(0, Math.ceil((new Date(activePlan.examDate).getTime() - Date.now()) / 86400000))
            : activePlan.daysRemaining || activePlan.totalDurationDays;
          const totalTasks = activePlan.days.reduce((acc, d) => acc + d.tasks.length, 0);
          const completedTasks = activePlan.days.reduce((acc, d) => acc + d.tasks.filter(t => t.completed).length, 0);
          const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
          const day1 = activePlan.days[0];
          const pendingDay1Tasks = day1 ? day1.tasks.filter(t => !t.completed) : [];

          return (
            <div className="bg-gradient-to-r from-emerald-950/40 via-cyan-950/30 to-slate-950/60 border border-emerald-500/25 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 rounded-xl bg-emerald-500/20 text-emerald-400">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-mono uppercase font-bold text-emerald-400">
                      Active Personalized Study Schedule
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30">
                      {daysRemaining} Days to Exam
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {activePlan.title}
                  </h3>
                  <p className="text-xs text-slate-300 max-w-2xl">
                    {activePlan.dailyHoursAvailable}h daily commitment • Weak Area Focus: <strong className="text-amber-300">{activePlan.weakSubjects.join(', ')}</strong>
                  </p>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <div className="text-right hidden sm:block">
                    <div className="text-xs font-mono font-bold text-white">{completedTasks}/{totalTasks} Tasks</div>
                    <div className="text-[10px] text-emerald-400 font-mono">{progress}% Complete</div>
                  </div>
                  <button
                    onClick={() => {
                      sound.playClick();
                      onNavigate('planner');
                    }}
                    className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 flex items-center space-x-2 transition-all cursor-pointer"
                  >
                    <span>Open Study Planner</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {pendingDay1Tasks.length > 0 && (
                <div className="pt-3 border-t border-white/5 flex items-center space-x-3 text-xs text-slate-300 overflow-x-auto">
                  <span className="text-[11px] font-mono font-bold text-cyan-400 shrink-0">Next Priority:</span>
                  <span className="truncate text-slate-200">
                    {pendingDay1Tasks[0].title} ({pendingDay1Tasks[0].durationMinutes}m)
                  </span>
                </div>
              )}
            </div>
          );
        })()
      ) : (
        <div className="bg-gradient-to-r from-cyan-950/30 via-slate-900/40 to-slate-950/60 border border-cyan-500/20 rounded-3xl p-5 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Upcoming Exams or Finals?</h4>
              <p className="text-xs text-slate-400">Generate a personalized daily study plan based on your available hours and weak subjects.</p>
            </div>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onNavigate('planner');
            }}
            className="px-4 py-2 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap transition-colors cursor-pointer"
          >
            Create Study Plan
          </button>
        </div>
      )}

      {/* 4-Card Quick Command Center */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-bold text-white">Active Cognitive Modalities</h2>
          </div>
          <span className="text-xs text-slate-400">Direct Command Launcher</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {/* Card 1: AI Tutor */}
          <div 
            onClick={() => {
              sound.playClick();
              onNavigate('socratic');
            }}
            className="group bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-cyan-500/40 p-5 rounded-3xl backdrop-blur-xl shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 text-[10px] font-mono border border-cyan-500/20">
                  AI Tutor
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                AI Tutor
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Personalized intelligent tutoring, inquiry, and concept breakdown powered by Gemini.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-cyan-400">
              <span>Start Session</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 2: Practice Generator */}
          <div 
            onClick={() => {
              sound.playClick();
              onNavigate('practice');
            }}
            className="group bg-gradient-to-b from-indigo-950/50 to-slate-900/70 hover:bg-indigo-950/70 border border-indigo-500/30 hover:border-indigo-400 p-5 rounded-3xl backdrop-blur-xl shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                  <Wand2 className="w-5 h-5" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-mono border border-indigo-500/30">
                  Unlimited
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                Practice Generator
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Generate unlimited targeted questions for any topic & difficulty with step-by-step logic.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-indigo-400">
              <span>Start Drill</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 3: Spaced Recall Deck (SM-2) */}
          <div 
            onClick={() => {
              sound.playClick();
              onNavigate('recall');
            }}
            className="group bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-blue-500/40 p-5 rounded-3xl backdrop-blur-xl shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform">
                  <Brain className="w-5 h-5" />
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                  dueCards.length > 0
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}>
                  {dueCards.length} Due
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">
                Active Recall Deck
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                SuperMemo SM-2 algorithmic flashcard reviews for long-term retention.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-blue-400">
              <span>{dueCards.length > 0 ? `Review (${dueCards.length})` : 'Open Deck'}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 4: Adaptive Quiz Arena */}
          <div 
            onClick={() => {
              sound.playClick();
              onNavigate('quiz');
            }}
            className="group bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-indigo-500/40 p-5 rounded-3xl backdrop-blur-xl shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                  <Zap className="w-5 h-5" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 text-[10px] font-mono border border-indigo-500/20">
                  Adaptive
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                Adaptive Quiz Arena
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Item Response Theory testing: questions get harder or easier in real-time based on your accuracy.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-indigo-400">
              <span>Launch Quiz</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 5: Exam Mode Simulation */}
          <div 
            onClick={() => {
              sound.playClick();
              onNavigate('exam');
            }}
            className="group bg-gradient-to-b from-indigo-950/40 to-slate-900/60 hover:bg-indigo-950/60 border border-indigo-500/30 hover:border-indigo-400 p-5 rounded-3xl backdrop-blur-xl shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-mono border border-indigo-500/30">
                  Exam Mode
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                Exam Mode
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Simulate an actual exam with a strict timer, sectional question distribution, and score reports.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-indigo-400">
              <span>Enter Exam</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 6: Curriculum Studio */}
          <div 
            onClick={() => {
              sound.playClick();
              onNavigate('paths');
            }}
            className="group bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-pink-500/40 p-5 rounded-3xl backdrop-blur-xl shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400 group-hover:scale-110 transition-transform">
                  <Compass className="w-5 h-5" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-300 text-[10px] font-mono border border-pink-500/20">
                  {paths.length} Paths
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-pink-300 transition-colors">
                Curriculum Studio
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                AI-structured multi-module syllabus roadmaps with progression tracking.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-pink-400">
              <span>Explore Studio</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUBJECT CATEGORY FILTER BAR */}
      {/* ========================================================================= */}
      <div className="bg-gradient-to-r from-slate-900/90 via-slate-900/80 to-slate-950/90 border border-white/10 rounded-3xl p-5 sm:p-6 backdrop-blur-xl shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 text-sm">
                <Filter className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white">Subject Category Filter</h2>
            </div>
            <p className="text-xs text-slate-400">
              Organize your curriculum roadmaps and active recall flashcard decks by academic subject.
            </p>
          </div>

          {/* Search Input & Reset */}
          <div className="flex items-center space-x-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topic or concept..."
                className="w-full pl-9 pr-8 py-1.5 bg-slate-950/80 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {(selectedSubject !== 'All' || searchQuery) && (
              <button
                onClick={() => {
                  sound.playClick();
                  setSelectedSubject('All');
                  setSearchQuery('');
                }}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer shrink-0"
                title="Reset subject filter"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Subject Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-thin">
          {SUBJECT_PRESETS.map((subj) => {
            const meta = SUBJECT_METADATA[subj];
            const isSelected = selectedSubject === subj;
            const stats = subjectMetrics[subj] || { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 };
            const totalItems = stats.pathsCount + stats.cardsCount;

            return (
              <button
                key={subj}
                onClick={() => handleSelectSubject(subj)}
                className={`group flex items-center space-x-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all duration-200 cursor-pointer shrink-0 border ${
                  isSelected
                    ? `bg-gradient-to-r ${meta.accentColor} text-slate-950 border-transparent shadow-lg shadow-cyan-500/10 font-extrabold scale-[1.02]`
                    : 'bg-slate-950/60 hover:bg-slate-900 border-white/10 text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                <span className="text-sm">{meta.icon}</span>
                <span>{meta.shortName}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  isSelected 
                    ? 'bg-slate-950/30 text-slate-950' 
                    : 'bg-white/5 text-slate-400 group-hover:text-slate-200'
                }`}>
                  {stats.pathsCount}p • {stats.cardsCount}c
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Filter Caption */}
        <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-2">
          <div className="flex items-center space-x-2">
            <span className="text-slate-300 font-semibold">{activeSubjectMeta.name}:</span>
            <span className="text-slate-400">{activeSubjectMeta.description}</span>
          </div>
          <div className="flex items-center space-x-3 text-[11px] font-mono">
            <span className="text-pink-300">{filteredPaths.length} Roadmaps</span>
            <span>•</span>
            <span className="text-blue-300">{filteredCards.length} Flashcards</span>
            {filteredDueCards.length > 0 && (
              <>
                <span>•</span>
                <span className="text-amber-300 font-bold">{filteredDueCards.length} Due for Recall</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN GRID: FILTERED ROADMAPS & SPACED RETRIEVAL QUEUE */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left 7 Columns: Active Curriculums & Spaced Due Cards Preview */}
        <div className="lg:col-span-7 space-y-6">
          {/* Active Learning Path Tracker */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div className="flex items-center space-x-2">
                <Compass className="w-4 h-4 text-pink-400" />
                <h3 className="text-sm font-bold text-white">Active Roadmap Progression</h3>
                <span className="px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-300 text-[10px] font-mono">
                  {filteredPaths.length} {selectedSubject !== 'All' ? selectedSubject : ''} Paths
                </span>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  onNavigate('paths');
                }}
                className="text-xs text-cyan-400 hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <span>View All Paths</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredPaths.length > 0 ? (
              <div className="space-y-3">
                {filteredPaths.slice(0, 3).map((path) => {
                  const subjectName = classifySubject(path);
                  const subjMeta = SUBJECT_METADATA[subjectName] || SUBJECT_METADATA.General;
                  const isCompleted = path.progressPercentage === 100 || (Boolean(path.modules?.length) && path.modules.every(m => m.completed));

                  return (
                    <div
                      key={path.id}
                      onClick={() => {
                        sound.playClick();
                        onNavigate('paths');
                      }}
                      className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 hover:border-pink-500/30 transition-all cursor-pointer space-y-2.5 group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-0.5 rounded-lg ${subjMeta.bgColor} border ${subjMeta.borderColor} ${subjMeta.textColor} text-[10px] font-bold flex items-center space-x-1`}>
                            <span>{subjMeta.icon}</span>
                            <span>{subjMeta.shortName}</span>
                          </span>
                          <span className="text-xs font-bold text-white group-hover:text-pink-300 transition-colors">
                            {path.topic}
                          </span>
                        </div>
                        {isCompleted ? (
                          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-lg flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>Completed</span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 bg-slate-900 border border-white/10 px-2 py-0.5 rounded-lg">
                            In Progress
                          </span>
                        )}
                      </div>

                      {/* Overview snippet if available */}
                      {path.overview && (
                        <p className="text-[11px] text-slate-400 line-clamp-1 leading-relaxed">
                          {path.overview}
                        </p>
                      )}

                      {/* Progress Bar - Only shown if completed */}
                      {isCompleted && (
                        <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500"
                            style={{ width: `100%` }}
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/5">
                        <span>
                          {isCompleted
                            ? `All ${path.modules?.length || 0} Modules Mastered`
                            : `${path.modules?.length || 0} Modules Total`}
                        </span>
                        <span className="text-cyan-400 group-hover:translate-x-0.5 transition-transform flex items-center space-x-1">
                          <span>{isCompleted ? 'Review Syllabus' : 'Start / Continue'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center space-y-3 bg-slate-950/40 rounded-2xl border border-white/5">
                <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-300">
                    No roadmaps found {selectedSubject !== 'All' ? `in ${selectedSubject}` : ''}
                  </div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {searchQuery 
                      ? `No learning paths matching "${searchQuery}". Try clearing your search.`
                      : `Generate an AI-structured roadmap for ${selectedSubject !== 'All' ? selectedSubject : 'any topic'} in Curriculum Studio.`
                    }
                  </p>
                </div>
                <button
                  onClick={() => {
                    sound.playClick();
                    onNavigate('paths');
                  }}
                  className="px-4 py-2 rounded-xl bg-pink-500/20 text-pink-300 border border-pink-500/30 text-xs font-bold hover:bg-pink-500/30 transition-all cursor-pointer inline-flex items-center space-x-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create {selectedSubject !== 'All' ? selectedSubject : ''} Roadmap</span>
                </button>
              </div>
            )}
          </div>

          {/* SuperMemo SM-2 Recall Queue Preview */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div className="flex items-center space-x-2">
                <Brain className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold text-white">Spaced Repetition Queue (SM-2)</h3>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 text-[10px] font-mono">
                  {filteredCards.length} {selectedSubject !== 'All' ? selectedSubject : ''} Cards
                </span>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {filteredDueCards.length} Due Today
              </span>
            </div>

            {filteredDueCards.length > 0 ? (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-500/30 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-blue-300">
                      {filteredDueCards.length} Flashcards in {selectedSubject !== 'All' ? selectedSubject : 'all subjects'} due for active recall
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Optimal review interval reached for maximum memory consolidation.
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      sound.playClick();
                      onNavigate('recall');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer shrink-0"
                  >
                    Start Review
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredDueCards.slice(0, 4).map((card) => {
                    const cardSubj = classifySubject(card);
                    const subjMeta = SUBJECT_METADATA[cardSubj] || SUBJECT_METADATA.General;

                    return (
                      <div 
                        key={card.id} 
                        onClick={() => {
                          sound.playClick();
                          onNavigate('recall');
                        }}
                        className="p-3.5 rounded-2xl bg-slate-950/60 border border-white/5 hover:border-blue-500/30 transition-all cursor-pointer text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${subjMeta.bgColor} ${subjMeta.textColor}`}>
                            {subjMeta.icon} {subjMeta.shortName}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">Interval: {card.interval}d</span>
                        </div>
                        <div className="font-semibold text-slate-200 line-clamp-2 leading-relaxed">
                          {card.front}
                        </div>
                        {card.keyConcept && (
                          <div className="text-[10px] text-cyan-300 font-mono flex items-center space-x-1">
                            <span>Key Concept:</span>
                            <span className="text-slate-300 font-sans">{card.keyConcept}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : filteredCards.length > 0 ? (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 flex items-center space-x-3 text-xs text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>All {filteredCards.length} {selectedSubject !== 'All' ? selectedSubject : ''} flashcards are up to date. Next reviews scheduled by SM-2.</span>
                </div>
                
                {/* Preview Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredCards.slice(0, 2).map((card) => {
                    const cardSubj = classifySubject(card);
                    const subjMeta = SUBJECT_METADATA[cardSubj] || SUBJECT_METADATA.General;
                    return (
                      <div 
                        key={card.id}
                        onClick={() => {
                          sound.playClick();
                          onNavigate('recall');
                        }}
                        className="p-3 rounded-xl bg-slate-950/60 border border-white/5 text-xs space-y-1.5 cursor-pointer hover:border-white/20 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${subjMeta.bgColor} ${subjMeta.textColor}`}>
                            {subjMeta.icon} {subjMeta.shortName}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">Due {card.dueDate || 'Soon'}</span>
                        </div>
                        <div className="font-semibold text-slate-200 line-clamp-1">{card.front}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-6 text-center space-y-3 bg-slate-950/40 rounded-2xl border border-white/5">
                <Brain className="w-8 h-8 text-slate-600 mx-auto" />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-300">
                    No flashcards found {selectedSubject !== 'All' ? `in ${selectedSubject}` : ''}
                  </div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Create flashcards with the SuperMemo SM-2 spaced repetition algorithm to master this subject.
                  </p>
                </div>
                <button
                  onClick={() => {
                    sound.playClick();
                    onNavigate('recall');
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-bold hover:bg-blue-500/30 transition-all cursor-pointer inline-flex items-center space-x-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create {selectedSubject !== 'All' ? selectedSubject : ''} Flashcards</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Columns: Topics Manager & Badges Showcase */}
        <div className="lg:col-span-5 space-y-6">
          {/* Saved Inquiry Topics & Interests */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div className="flex items-center space-x-2">
                <Target className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">Focus Inquiry Topics</h3>
              </div>
              <button
                onClick={() => setIsAddingTopic(true)}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-400 text-xs transition-colors cursor-pointer"
                title="Add Topic"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Add Topic Form */}
            {isAddingTopic && (
              <form onSubmit={handleAddTopic} className="flex items-center space-x-2 animate-fadeIn">
                <input
                  type="text"
                  autoFocus
                  value={newTopicInput}
                  onChange={(e) => setNewTopicInput(e.target.value)}
                  placeholder="e.g. Distributed Systems"
                  className="flex-1 bg-slate-950 border border-cyan-500/50 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingTopic(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* Topics Pill List */}
            <div className="flex flex-wrap gap-2">
              {(profile?.savedTopics || ['Cognitive Science', 'Quantum Computing', 'Artificial Intelligence', 'Linear Algebra', 'World History']).map((t) => {
                const topicSubj = classifySubject({ topic: t });
                const meta = SUBJECT_METADATA[topicSubj] || SUBJECT_METADATA.General;

                return (
                  <div
                    key={t}
                    className="group flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/10 hover:border-cyan-500/30 text-xs text-slate-300 transition-colors"
                  >
                    <span className="text-xs">{meta.icon}</span>
                    <button
                      onClick={() => {
                        sound.playClick();
                        if (onLaunchSocraticTopic) onLaunchSocraticTopic(t);
                        onNavigate('socratic');
                      }}
                      className="hover:text-cyan-300 cursor-pointer font-medium"
                      title={`Start AI Tutoring Session on ${t}`}
                    >
                      {t}
                    </button>
                    <button
                      onClick={() => handleRemoveTopic(t)}
                      className="text-slate-500 hover:text-rose-400 p-0.5"
                      title="Remove topic"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Subject Launchers */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">Subject Quick Launch</h3>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">1-Click AI Sessions</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { name: 'Mathematics', topic: 'Linear Algebra & Calculus', icon: '📐', mode: 'socratic' as LearningMode },
                { name: 'Science', topic: 'Quantum Physics & Relativity', icon: '🔬', mode: 'socratic' as LearningMode },
                { name: 'History', topic: 'The Enlightenment & Revolutions', icon: '🏛️', mode: 'socratic' as LearningMode },
                { name: 'Computer Science', topic: 'Algorithms & Complexity', icon: '💻', mode: 'quiz' as LearningMode },
              ].map((item) => (
                <button
                  key={item.name}
                  onClick={() => {
                    sound.playClick();
                    if (onLaunchSocraticTopic) onLaunchSocraticTopic(item.topic);
                    onNavigate(item.mode);
                  }}
                  className="p-3 rounded-2xl bg-slate-950/60 border border-white/10 hover:border-cyan-500/40 text-left transition-all group cursor-pointer"
                >
                  <div className="text-lg mb-1">{item.icon}</div>
                  <div className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">{item.name}</div>
                  <div className="text-[10px] text-slate-400 line-clamp-1">{item.topic}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Mastery Achievements Mini Reel */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div className="flex items-center space-x-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Unlocked Achievements</h3>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  onNavigate('profile');
                }}
                className="text-xs text-cyan-400 hover:underline cursor-pointer"
              >
                View Hub →
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {unlockedBadges.slice(0, 4).map((badge) => (
                <div
                  key={badge.id}
                  className="p-3 rounded-2xl bg-slate-950/60 border border-cyan-500/20 flex items-center space-x-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-xl shrink-0">
                    {badge.icon}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white line-clamp-1">{badge.title}</div>
                    <div className="text-[10px] text-cyan-300 font-mono">Unlocked</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
