import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  Sparkles, 
  Target, 
  Clock, 
  CheckCircle2, 
  Circle, 
  Flame, 
  Brain, 
  Zap, 
  ArrowRight, 
  ChevronRight, 
  ChevronLeft, 
  Plus, 
  Trash2, 
  Copy, 
  Check, 
  Share2, 
  Layers, 
  AlertTriangle, 
  BookOpen, 
  BarChart3, 
  Award, 
  Lightbulb, 
  TrendingUp,
  RefreshCw,
  Sliders,
  CheckCheck,
  BookmarkCheck,
  FileText,
  Timer
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { StudyPlan, StudyPlanDay, StudyPlanTask, UserProfile, LearningMode } from '../types';
import { aiService } from '../services/aiService';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';

interface StudyPlannerProps {
  profile: UserProfile | null;
  onAwardXP: (amount: number, minutes?: number) => void;
  onLaunchSocratic: (seedPrompt: string, topic: string) => void;
  onNavigate: (mode: LearningMode) => void;
}

// Domain presets for quick 1-click wizard selection
const PRESET_STUDY_GOALS = [
  {
    examName: 'AP Physics C: Mechanics & E&M',
    targetGoal: 'Score 5 / Grade A with 90%+ conceptual mastery',
    durationDays: 7,
    dailyHours: 1.5,
    weakSubjects: ['Rotational Dynamics & Torque', 'Faraday’s Law & Induced EMF'],
    strongSubjects: ['Kinematics', 'Newtonian Gravity'],
    category: 'Science'
  },
  {
    examName: 'MCAT Biological & Physical Foundations',
    targetGoal: 'Score 515+ with high-yield recall automaticity',
    durationDays: 14,
    dailyHours: 2.5,
    weakSubjects: ['Enzyme Kinetics (Michaelis-Menten)', 'Thermodynamics & Gibbs Free Energy', 'Action Potentials & Synapses'],
    strongSubjects: ['Organic Chemistry Nomenclature', 'Cell Organelle Functions'],
    category: 'Medical / Biology'
  },
  {
    examName: 'Technical Coding Interview & System Design',
    targetGoal: 'Master Dynamic Programming, Graphs & System Scaling',
    durationDays: 14,
    dailyHours: 2.0,
    weakSubjects: ['Dynamic Programming & Memoization', 'Graph Traversals (Dijkstra, Topological Sort)', 'Distributed Cache Invalidation'],
    strongSubjects: ['Array Manipulations', 'Two-Pointer Technique'],
    category: 'Computer Science'
  },
  {
    examName: 'Calculus III & Linear Algebra Final Exam',
    targetGoal: 'Master Vector Calculus, Eigenvalues & Green’s Theorem',
    durationDays: 7,
    dailyHours: 1.5,
    weakSubjects: ['Surface Integrals & Divergence Theorem', 'Eigenvalues & Matrix Diagonalization'],
    strongSubjects: ['Partial Derivatives', 'Dot & Cross Products'],
    category: 'Mathematics'
  },
  {
    examName: 'Standardized GRE / SAT Quantitative Reasoning',
    targetGoal: 'Flawless 170 / 800 Quantitative Section Score',
    durationDays: 10,
    dailyHours: 1.0,
    weakSubjects: ['Permutations & Combinatorics', 'Probability Densities', 'Coordinate Geometry Traps'],
    strongSubjects: ['Algebraic Equations', 'Arithmetic Proportions'],
    category: 'Aptitude'
  }
];

export const StudyPlanner: React.FC<StudyPlannerProps> = ({
  profile,
  onAwardXP,
  onLaunchSocratic,
  onNavigate
}) => {
  const uid = profile?.uid || 'guest';
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [activeViewTab, setActiveViewTab] = useState<'day' | 'week' | 'weakness' | 'milestones'>('day');
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Form State for Generator Wizard
  const [formExamName, setFormExamName] = useState('');
  const [formExamDate, setFormExamDate] = useState('');
  const [formDailyHours, setFormDailyHours] = useState(1.5);
  const [formDurationDays, setFormDurationDays] = useState(7);
  const [formWeakSubjects, setFormWeakSubjects] = useState<string[]>([]);
  const [formStrongSubjects, setFormStrongSubjects] = useState<string[]>([]);
  const [formWeakInput, setFormWeakInput] = useState('');
  const [formStrongInput, setFormStrongInput] = useState('');
  const [formPace, setFormPace] = useState<'Intensive Sprint' | 'Balanced Regular' | 'Light Habit'>('Balanced Regular');
  const [formGoal, setFormGoal] = useState('');

  // Load study plans from database / local storage
  const loadStudyPlans = async () => {
    setIsLoading(true);
    try {
      const fetched = await storageService.getStudyPlans(uid);
      setPlans(fetched);
      if (fetched.length > 0) {
        if (!activePlanId || !fetched.some(p => p.id === activePlanId)) {
          setActivePlanId(fetched[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load study plans:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStudyPlans();
  }, [uid]);

  const activePlan = useMemo(() => {
    return plans.find(p => p.id === activePlanId) || plans[0] || null;
  }, [plans, activePlanId]);

  const activeDay = useMemo(() => {
    if (!activePlan || !activePlan.days || activePlan.days.length === 0) return null;
    return activePlan.days.find(d => d.dayNumber === selectedDayNumber) || activePlan.days[0];
  }, [activePlan, selectedDayNumber]);

  // Handle task checkbox toggle
  const handleToggleTask = async (taskId: string, durationMins: number) => {
    if (!activePlan) return;
    sound.playClick();

    const wasCompleted = activeDay?.tasks.find(t => t.id === taskId)?.completed;

    const updated = await storageService.toggleStudyPlanTask(uid, activePlan.id, taskId);
    if (updated) {
      setPlans(prev => prev.map(p => (p.id === updated.id ? updated : p)));

      // If completing (not unchecking), celebrate and award XP
      if (!wasCompleted) {
        sound.playSuccess();
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#06b6d4', '#3b82f6', '#10b981', '#f59e0b']
        });
        onAwardXP(25, durationMins || 20);
      }
    }
  };

  // Add Weak Subject Tag
  const handleAddWeakSubject = () => {
    const trimmed = formWeakInput.trim();
    if (trimmed && !formWeakSubjects.includes(trimmed)) {
      setFormWeakSubjects(prev => [...prev, trimmed]);
      setFormWeakInput('');
    }
  };

  const handleRemoveWeakSubject = (tag: string) => {
    setFormWeakSubjects(prev => prev.filter(t => t !== tag));
  };

  // Add Strong Subject Tag
  const handleAddStrongSubject = () => {
    const trimmed = formStrongInput.trim();
    if (trimmed && !formStrongSubjects.includes(trimmed)) {
      setFormStrongSubjects(prev => [...prev, trimmed]);
      setFormStrongInput('');
    }
  };

  const handleRemoveStrongSubject = (tag: string) => {
    setFormStrongSubjects(prev => prev.filter(t => t !== tag));
  };

  // Apply Preset
  const handleApplyPreset = (preset: typeof PRESET_STUDY_GOALS[0]) => {
    sound.playClick();
    setFormExamName(preset.examName);
    setFormGoal(preset.targetGoal);
    setFormDurationDays(preset.durationDays);
    setFormDailyHours(preset.dailyHours);
    setFormWeakSubjects(preset.weakSubjects);
    setFormStrongSubjects(preset.strongSubjects);
  };

  // Generate Plan via AI
  const handleGeneratePlan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!formExamName.trim()) return;

    sound.playClick();
    setIsGenerating(true);

    try {
      const generated = await aiService.generateStudyPlan({
        examName: formExamName.trim(),
        examDate: formExamDate,
        dailyHours: formDailyHours,
        durationDays: formDurationDays,
        weakSubjects: formWeakSubjects.length > 0 ? formWeakSubjects : ['Key Foundation Concepts'],
        strongSubjects: formStrongSubjects,
        learningPace: formPace,
        targetGoal: formGoal
      });

      // Calculate days remaining if date provided
      let daysRemaining: number | undefined;
      if (formExamDate) {
        const targetMs = new Date(formExamDate).getTime();
        const diffDays = Math.ceil((targetMs - Date.now()) / 86400000);
        daysRemaining = diffDays > 0 ? diffDays : formDurationDays;
      }

      const newPlan: StudyPlan = {
        id: `plan_${Date.now()}`,
        userId: uid,
        title: generated.title || `${formExamName} Personalized Plan`,
        examName: formExamName,
        examDate: formExamDate,
        daysRemaining,
        dailyHoursAvailable: formDailyHours,
        totalDurationDays: formDurationDays,
        weakSubjects: formWeakSubjects,
        strongSubjects: formStrongSubjects,
        learningPace: formPace,
        methodologyFocus: generated.methodologyFocus || ['Spaced Repetition SM-2', 'Targeted Weak Areas', 'Socratic Inquiry'],
        strategySummary: generated.strategySummary || `Tailored ${formDurationDays}-day plan for ${formExamName}.`,
        days: generated.days || [],
        milestones: generated.milestones || [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        overallProgress: 0
      };

      await storageService.saveStudyPlan(newPlan);
      setPlans(prev => [newPlan, ...prev]);
      setActivePlanId(newPlan.id);
      setSelectedDayNumber(1);
      setShowCreateModal(false);
      sound.playSuccess();
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.6 }
      });
      onAwardXP(50, 0);
    } catch (err) {
      console.error('Plan generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Delete current plan
  const handleDeletePlan = async (planId: string) => {
    if (!confirm('Are you sure you want to delete this study plan?')) return;
    sound.playClick();
    await storageService.deleteStudyPlan(uid, planId);
    setPlans(prev => {
      const filtered = prev.filter(p => p.id !== planId);
      if (activePlanId === planId && filtered.length > 0) {
        setActivePlanId(filtered[0].id);
      }
      return filtered;
    });
  };

  // Copy Plan as Markdown
  const handleCopyMarkdown = () => {
    if (!activePlan) return;
    sound.playClick();

    let md = `# 📅 Personalized Study Plan: ${activePlan.title}\n`;
    md += `**Target Exam:** ${activePlan.examName} ${activePlan.examDate ? `(Date: ${activePlan.examDate})` : ''}\n`;
    md += `**Commitment:** ${activePlan.dailyHoursAvailable} hrs/day • **Duration:** ${activePlan.totalDurationDays} Days\n`;
    md += `**Weak Focus Areas:** ${activePlan.weakSubjects.join(', ')}\n\n`;
    md += `## 🎯 Strategy Overview\n${activePlan.strategySummary}\n\n`;
    md += `## 📆 Daily Schedule\n`;

    activePlan.days.forEach(d => {
      md += `\n### ${d.dateLabel} - ${d.theme}\n`;
      md += `*Focus Subject:* ${d.focusSubject} (${d.estimatedMinutes} mins)\n`;
      md += `*Pro-Tip:* ${d.dailyProTip}\n`;
      d.tasks.forEach(t => {
        md += `- [${t.completed ? 'x' : ' '}] **${t.title}** (${t.durationMinutes}m) [Priority: ${t.priority.toUpperCase()}]\n`;
        if (t.guidanceNotes) md += `  - Guidance: ${t.guidanceNotes}\n`;
      });
    });

    navigator.clipboard.writeText(md);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  // Days remaining calculation
  const computedDaysRemaining = useMemo(() => {
    if (!activePlan) return null;
    if (activePlan.examDate) {
      const diff = Math.ceil((new Date(activePlan.examDate).getTime() - Date.now()) / 86400000);
      return diff > 0 ? diff : 0;
    }
    return activePlan.daysRemaining || activePlan.totalDurationDays;
  }, [activePlan]);

  // Overall task stats
  const totalTasksCount = useMemo(() => {
    if (!activePlan) return 0;
    return activePlan.days.reduce((acc, d) => acc + d.tasks.length, 0);
  }, [activePlan]);

  const completedTasksCount = useMemo(() => {
    if (!activePlan) return 0;
    return activePlan.days.reduce((acc, d) => acc + d.tasks.filter(t => t.completed).length, 0);
  }, [activePlan]);

  const overallProgressPercentage = totalTasksCount > 0 
    ? Math.round((completedTasksCount / totalTasksCount) * 100) 
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Top Header & Quick Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
        <div>
          <div className="flex items-center space-x-3 mb-1.5">
            <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-lg shadow-cyan-500/10">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Personalized Study Plan
                </h1>
                <span className="text-[11px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30">
                  AI Adaptive
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">
                Cognitively sequenced daily & weekly roadmaps targeting your upcoming exams, available hours & weak subjects
              </p>
            </div>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Plan Switcher Dropdown */}
          {plans.length > 1 && (
            <select
              value={activePlanId || ''}
              onChange={(e) => {
                sound.playClick();
                setActivePlanId(e.target.value);
                setSelectedDayNumber(1);
              }}
              className="bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-semibold rounded-2xl px-3.5 py-2.5 focus:outline-none focus:border-cyan-500/50 cursor-pointer"
            >
              {plans.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.overallProgress || 0}%)
                </option>
              ))}
            </select>
          )}

          {activePlan && (
            <button
              onClick={handleCopyMarkdown}
              className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white text-xs font-semibold transition-all cursor-pointer"
              title="Copy study schedule as Markdown"
            >
              {copiedSummary ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-cyan-400" />}
              <span>{copiedSummary ? 'Copied' : 'Export Plan'}</span>
            </button>
          )}

          <button
            id="open-study-plan-generator-btn"
            onClick={() => {
              sound.playClick();
              setShowCreateModal(true);
            }}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all cursor-pointer active:scale-95"
          >
            <Sparkles className="w-4 h-4 fill-slate-950" />
            <span>Generate New Plan</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center space-y-4">
          <div className="w-12 h-12 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-400 text-sm">Loading your personalized study roadmaps...</p>
        </div>
      ) : !activePlan ? (
        /* Empty State */
        <div className="py-16 text-center bg-white/[0.02] border border-white/10 rounded-3xl p-8 max-w-2xl mx-auto space-y-6">
          <div className="w-16 h-16 rounded-3xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center mx-auto shadow-xl">
            <Target className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">No Active Study Plans Yet</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Create a personalized daily/weekly schedule tailored to your upcoming exam dates, daily free time, and highest-priority weak areas.
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-cyan-500/20"
          >
            Create Your First Study Plan
          </button>
        </div>
      ) : (
        /* Main Active Plan Canvas */
        <div className="space-y-8">
          {/* Cockpit Overview Cards Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Exam & Countdown */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-5 relative overflow-hidden backdrop-blur-xl shadow-lg group hover:border-cyan-500/30 transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono uppercase font-bold text-cyan-400 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" />
                  Target Exam
                </span>
                {computedDaysRemaining !== null && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-mono">
                    {computedDaysRemaining}d remaining
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-white truncate" title={activePlan.examName}>
                {activePlan.examName}
              </h3>
              <p className="text-xs text-slate-400 mt-1 truncate">
                {activePlan.examDate ? `Exam: ${activePlan.examDate}` : `${activePlan.totalDurationDays} Day Sprint`}
              </p>
            </div>

            {/* Daily Study Commitment */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-5 relative overflow-hidden backdrop-blur-xl shadow-lg group hover:border-cyan-500/30 transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono uppercase font-bold text-blue-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Daily Time Budget
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-mono">
                  {activePlan.learningPace}
                </span>
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-black text-white font-mono">
                  {activePlan.dailyHoursAvailable}
                </span>
                <span className="text-xs text-slate-400">hours / day</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {Math.round(activePlan.dailyHoursAvailable * 60)} mins daily structured focus
              </p>
            </div>

            {/* Weak Subject Focus Ratio */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-5 relative overflow-hidden backdrop-blur-xl shadow-lg group hover:border-cyan-500/30 transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono uppercase font-bold text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Weak Areas Focus
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                  {activePlan.weakSubjects.length} subjects
                </span>
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-black text-amber-400 font-mono">65%</span>
                <span className="text-xs text-slate-400">weighted effort</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 truncate" title={activePlan.weakSubjects.join(', ')}>
                {activePlan.weakSubjects[0] || 'Prioritized Blitz'}
              </p>
            </div>

            {/* Overall Plan Completion */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-5 relative overflow-hidden backdrop-blur-xl shadow-lg group hover:border-cyan-500/30 transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono uppercase font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCheck className="w-3.5 h-3.5" />
                  Plan Progress
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                  {completedTasksCount}/{totalTasksCount} tasks
                </span>
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-black text-emerald-400 font-mono">
                  {overallProgressPercentage}%
                </span>
                <span className="text-xs text-slate-400">completed</span>
              </div>
              <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-emerald-500/50"
                  style={{ width: `${overallProgressPercentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* Strategy Summary Banner */}
          <div className="bg-gradient-to-r from-cyan-950/40 via-blue-950/30 to-slate-950/60 border border-cyan-500/20 rounded-3xl p-5 sm:p-6 backdrop-blur-xl relative">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex items-center space-x-2 text-xs font-mono uppercase font-bold text-cyan-400">
                  <Lightbulb className="w-4 h-4" />
                  <span>Cognitive Strategy Blueprint</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {activePlan.strategySummary}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activePlan.methodologyFocus.map((mf, idx) => (
                    <span 
                      key={idx}
                      className="text-[10px] px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/10 text-cyan-300 font-mono"
                    >
                      ✓ {mf}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0 self-end md:self-center">
                <button
                  onClick={() => handleDeletePlan(activePlan.id)}
                  className="p-2.5 rounded-2xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-white/10 transition-colors cursor-pointer"
                  title="Delete this study plan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* View Modes Tabs */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4 flex-wrap gap-3">
            <div className="flex items-center space-x-2 bg-slate-950/60 p-1.5 rounded-2xl border border-white/10">
              <button
                onClick={() => {
                  sound.playClick();
                  setActiveViewTab('day');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                  activeViewTab === 'day'
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Day-by-Day Schedule</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setActiveViewTab('week');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                  activeViewTab === 'week'
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Weekly Grid Matrix</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setActiveViewTab('weakness');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                  activeViewTab === 'weakness'
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Weak Area Interventions</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setActiveViewTab('milestones');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                  activeViewTab === 'milestones'
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Exam Milestones</span>
              </button>
            </div>

            <div className="text-xs text-slate-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Earn <strong className="text-cyan-400">+25 XP</strong> for every scheduled task checked off!</span>
            </div>
          </div>

          {/* VIEW TAB 1: DAY-BY-DAY INTERACTIVE SCHEDULE */}
          {activeViewTab === 'day' && (
            <div className="space-y-6">
              {/* Day Carousel Selector */}
              <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-thin">
                {activePlan.days.map(day => {
                  const isSelected = day.dayNumber === selectedDayNumber;
                  const isAllTasksDone = day.tasks.length > 0 && day.tasks.every(t => t.completed);
                  const completedTasksInDay = day.tasks.filter(t => t.completed).length;

                  return (
                    <button
                      key={day.dayNumber}
                      onClick={() => {
                        sound.playClick();
                        setSelectedDayNumber(day.dayNumber);
                      }}
                      className={`flex flex-col items-center justify-between min-w-[105px] sm:min-w-[125px] p-3 rounded-2xl border transition-all cursor-pointer text-left shrink-0 ${
                        isSelected
                          ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-lg shadow-cyan-500/10'
                          : isAllTasksDone
                          ? 'bg-emerald-950/20 border-emerald-500/30 text-slate-300 hover:border-emerald-500/50'
                          : 'bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="text-[11px] font-mono font-bold">
                          {day.dateLabel}
                        </span>
                        {isAllTasksDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <span className="text-[10px] font-mono text-slate-500">
                            {completedTasksInDay}/{day.tasks.length}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-200 truncate w-full">
                        {day.focusSubject}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Content Card */}
              {activeDay && (
                <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-xl space-y-6">
                  {/* Day Header Banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/5">
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wide">
                          {activeDay.dateLabel} Focus Session
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono">
                          {activeDay.estimatedMinutes} Mins Allocated
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-white">
                        {activeDay.theme}
                      </h2>
                      <p className="text-xs sm:text-sm text-cyan-300 font-medium mt-1">
                        Primary Topic: {activeDay.focusSubject}
                      </p>
                    </div>

                    {/* Pro-Tip Pill */}
                    <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3 max-w-sm">
                      <div className="flex items-start space-x-2">
                        <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] font-mono uppercase font-bold text-amber-400 block">
                            Daily Cognitive Pro-Tip
                          </span>
                          <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5">
                            {activeDay.dailyProTip}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Day Tasks List */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-mono uppercase font-bold text-slate-400 flex items-center gap-1.5">
                        <BookmarkCheck className="w-3.5 h-3.5 text-cyan-400" />
                        Targeted Task Blocks ({activeDay.tasks.filter(t => t.completed).length}/{activeDay.tasks.length} Completed)
                      </h3>
                      <span className="text-xs text-slate-500 font-mono">
                        Click tasks to check off & earn XP
                      </span>
                    </div>

                    <div className="space-y-3">
                      {activeDay.tasks.map((task, idx) => {
                        const isDone = task.completed;
                        const isDeepDive = task.type === 'concept_deep_dive';
                        const isRecall = task.type === 'active_recall';
                        const isQuiz = task.type === 'practice_quiz' || task.type === 'mock_exam';

                        return (
                          <div
                            key={task.id}
                            className={`rounded-2xl border p-4 sm:p-5 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                              isDone
                                ? 'bg-emerald-950/15 border-emerald-500/30 opacity-90'
                                : 'bg-slate-950/60 border-white/10 hover:border-cyan-500/40 hover:bg-slate-950/80 shadow-md'
                            }`}
                          >
                            {/* Left Side: Checkbox + Title + Meta */}
                            <div className="flex items-start space-x-3.5 flex-1">
                              <button
                                type="button"
                                onClick={() => handleToggleTask(task.id, task.durationMinutes)}
                                className={`mt-0.5 p-1 rounded-xl transition-colors cursor-pointer shrink-0 ${
                                  isDone
                                    ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                                    : 'bg-white/5 text-slate-400 hover:text-cyan-400 hover:bg-white/10'
                                }`}
                                title={isDone ? "Mark Incomplete" : "Mark Complete (+25 XP)"}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                                ) : (
                                  <Circle className="w-5 h-5" />
                                )}
                              </button>

                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                                  <span
                                    className={`text-sm sm:text-base font-bold transition-colors ${
                                      isDone ? 'line-through text-slate-400' : 'text-slate-100'
                                    }`}
                                  >
                                    {task.title}
                                  </span>

                                  {/* Task Type Badge */}
                                  <span
                                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full uppercase font-bold ${
                                      isDeepDive
                                        ? 'bg-cyan-500/20 text-cyan-300'
                                        : isRecall
                                        ? 'bg-blue-500/20 text-blue-300'
                                        : isQuiz
                                        ? 'bg-indigo-500/20 text-indigo-300'
                                        : 'bg-amber-500/20 text-amber-300'
                                    }`}
                                  >
                                    {task.type.replace('_', ' ')}
                                  </span>

                                  {/* Priority Badge */}
                                  <span
                                    className={`text-[9px] font-mono px-2 py-0.2 rounded-full uppercase font-semibold ${
                                      task.priority === 'high'
                                        ? 'bg-rose-500/20 text-rose-300'
                                        : task.priority === 'medium'
                                        ? 'bg-amber-500/20 text-amber-300'
                                        : 'bg-slate-500/20 text-slate-300'
                                    }`}
                                  >
                                    {task.priority} Priority
                                  </span>
                                </div>

                                {task.guidanceNotes && (
                                  <p className="text-xs text-slate-400 leading-relaxed">
                                    {task.guidanceNotes}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Right Side: Duration + Quick Launcher Buttons */}
                            <div className="flex items-center space-x-3 shrink-0 self-end md:self-center">
                              <span className="text-xs font-mono font-semibold text-slate-400 flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                                {task.durationMinutes} mins
                              </span>

                              {/* Action Launchers based on task type */}
                              {task.socraticSeedPrompt && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sound.playClick();
                                    onLaunchSocratic(task.socraticSeedPrompt!, task.topic || activeDay.focusSubject);
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 hover:border-cyan-400 text-cyan-300 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm group"
                                  title="Launch AI Socratic Tutor with seed question for this task"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
                                  <span>AI Tutor</span>
                                </button>
                              )}

                              {isRecall && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sound.playClick();
                                    onNavigate('recall');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                                >
                                  <Brain className="w-3.5 h-3.5" />
                                  <span>Flashcards</span>
                                </button>
                              )}

                              {isQuiz && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sound.playClick();
                                    onNavigate('quiz');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                                >
                                  <Zap className="w-3.5 h-3.5" />
                                  <span>Arena</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Day Reflection Question */}
                  {activeDay.reflectionQuestion && (
                    <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 flex items-start space-x-3 text-xs">
                      <Lightbulb className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-200">End-of-Day Socratic Reflection:</span>
                        <p className="text-slate-400 mt-0.5 italic">
                          "{activeDay.reflectionQuestion}"
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* VIEW TAB 2: WEEKLY GRID OVERVIEW */}
          {activeViewTab === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activePlan.days.map(day => {
                const totalDayTasks = day.tasks.length;
                const completedDayTasks = day.tasks.filter(t => t.completed).length;
                const isComplete = totalDayTasks > 0 && totalDayTasks === completedDayTasks;

                return (
                  <div
                    key={day.dayNumber}
                    onClick={() => {
                      sound.playClick();
                      setSelectedDayNumber(day.dayNumber);
                      setActiveViewTab('day');
                    }}
                    className={`rounded-3xl border p-5 transition-all cursor-pointer space-y-4 hover:scale-101 flex flex-col justify-between ${
                      isComplete
                        ? 'bg-emerald-950/20 border-emerald-500/30'
                        : 'bg-slate-900/60 border-white/10 hover:border-cyan-500/40 hover:bg-slate-900/80 shadow-lg'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-cyan-400">
                          {day.dateLabel}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
                          {day.estimatedMinutes} mins
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-white leading-snug">
                        {day.theme}
                      </h4>
                      <p className="text-xs text-cyan-300 font-medium truncate">
                        {day.focusSubject}
                      </p>

                      <div className="space-y-1.5 pt-2 border-t border-white/5">
                        {day.tasks.map(t => (
                          <div key={t.id} className="flex items-center space-x-2 text-xs text-slate-300">
                            {t.completed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span className={`truncate ${t.completed ? 'line-through text-slate-500' : ''}`}>
                              {t.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-white/5 text-[11px] text-slate-400">
                      <span>{completedDayTasks}/{totalDayTasks} completed</span>
                      <span className="text-cyan-400 font-bold flex items-center gap-1">
                        Open Day <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* VIEW TAB 3: WEAK AREA INTERVENTIONS */}
          {activeViewTab === 'weakness' && (
            <div className="space-y-6">
              <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-xl space-y-6">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                    Targeted Weak Subject Diagnostic Matrix
                  </h3>
                  <p className="text-xs text-slate-400">
                    65% of your plan's duration is systematically front-loaded to eliminate blind spots in these key areas
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activePlan.weakSubjects.map((sub, idx) => {
                    const relatedTasks = activePlan.days.flatMap(d => d.tasks).filter(t => t.topic.toLowerCase().includes(sub.toLowerCase()) || t.subject?.toLowerCase().includes(sub.toLowerCase()) || t.title.toLowerCase().includes(sub.toLowerCase()));
                    const completedRelated = relatedTasks.filter(t => t.completed).length;

                    return (
                      <div key={idx} className="bg-slate-950/60 border border-amber-500/20 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono uppercase font-bold text-amber-400">
                            High-Priority Weak Area #{idx + 1}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                            {completedRelated}/{relatedTasks.length || 3} Tasks Cleared
                          </span>
                        </div>

                        <h4 className="text-base font-bold text-white">
                          {sub}
                        </h4>

                        <p className="text-xs text-slate-400 leading-relaxed">
                          Recommended strategy: Prioritize deep Socratic first-principles inquiry to verify why edge cases fail, followed by SM-2 spaced retrieval drills.
                        </p>

                        <div className="pt-2 flex items-center space-x-2">
                          <button
                            onClick={() => {
                              sound.playClick();
                              onLaunchSocratic(
                                `I have an upcoming exam on ${activePlan.examName}. My weak area is "${sub}". Can you diagnose my understanding with 3 conceptual questions?`,
                                sub
                              );
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Diagnose with AI Tutor</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* VIEW TAB 4: EXAM MILESTONES ROADMAP */}
          {activeViewTab === 'milestones' && (
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-xl space-y-6">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-cyan-400" />
                  Target Exam Milestones & Checkpoints
                </h3>
                <p className="text-xs text-slate-400">
                  Key benchmarks along your preparation timeline to guarantee test-day automaticity
                </p>
              </div>

              <div className="space-y-4 pt-2">
                {activePlan.milestones.map((ms, idx) => (
                  <div
                    key={idx}
                    className="flex items-start space-x-4 p-4 rounded-2xl bg-white/[0.02] border border-white/10"
                  >
                    <div className="w-9 h-9 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-mono font-bold text-xs shrink-0 border border-cyan-500/30">
                      Day {ms.dayTarget}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {ms.title}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                        {ms.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* GENERATE NEW STUDY PLAN MODAL WIZARD */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-slate-950 border border-white/15 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Generate Personalized AI Study Plan
                  </h3>
                  <p className="text-xs text-slate-400">
                    Tailored to your exam dates, daily hours & weak subjects
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Quick 1-Click Domain Presets */}
            <div className="py-3 border-b border-white/5 shrink-0">
              <span className="text-[10px] uppercase font-mono font-bold text-slate-400 block mb-2">
                1-Click Presets (Optional):
              </span>
              <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-thin">
                {PRESET_STUDY_GOALS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 hover:border-cyan-400 border border-white/10 text-[11px] text-slate-300 hover:text-white font-medium whitespace-nowrap transition-all cursor-pointer"
                  >
                    {preset.examName}
                  </button>
                ))}
              </div>
            </div>

            {/* Wizard Form Body */}
            <form onSubmit={handleGeneratePlan} className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {/* Exam Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Target Exam or Learning Goal <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formExamName}
                  onChange={(e) => setFormExamName(e.target.value)}
                  placeholder="e.g., AP Physics C, MCAT Organic Chemistry, Final Calculus Exam, Coding Interview"
                  className="w-full bg-slate-900/90 border border-white/10 rounded-2xl py-2.5 px-4 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              {/* Exam Date & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    Exam Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formExamDate}
                    onChange={(e) => setFormExamDate(e.target.value)}
                    className="w-full bg-slate-900/90 border border-white/10 rounded-2xl py-2.5 px-4 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    Plan Duration (Days)
                  </label>
                  <select
                    value={formDurationDays}
                    onChange={(e) => setFormDurationDays(Number(e.target.value))}
                    className="w-full bg-slate-900/90 border border-white/10 rounded-2xl py-2.5 px-4 text-xs text-slate-100 focus:outline-none focus:border-cyan-500/50 cursor-pointer"
                  >
                    <option value={5}>5-Day High-Impact Blitz</option>
                    <option value={7}>7-Day Standard Sprint (1 Week)</option>
                    <option value={14}>14-Day Comprehensive Sprint (2 Weeks)</option>
                    <option value={21}>21-Day Deep Mastery (3 Weeks)</option>
                    <option value={30}>30-Day Complete Semester Overhaul</option>
                  </select>
                </div>
              </div>

              {/* Available Time Budget Slider */}
              <div className="space-y-2 bg-white/[0.02] p-4 rounded-2xl border border-white/5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    Available Time Commitment:
                  </span>
                  <span className="font-mono text-cyan-300 text-sm">{formDailyHours} hours / day ({Math.round(formDailyHours * 60)} mins)</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="5.0"
                  step="0.5"
                  value={formDailyHours}
                  onChange={(e) => setFormDailyHours(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>30 mins (Light)</span>
                  <span>1.5 hrs (Balanced)</span>
                  <span>3+ hrs (Intensive)</span>
                </div>
              </div>

              {/* Weak Subjects Input */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Identified Weak Subjects / Tricky Topics (Will receive 65% focus):
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={formWeakInput}
                    onChange={(e) => setFormWeakInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddWeakSubject();
                      }
                    }}
                    placeholder="Type a weak subtopic and press Enter or click Add"
                    className="flex-1 bg-slate-900/90 border border-white/10 rounded-2xl py-2 px-3.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                  />
                  <button
                    type="button"
                    onClick={handleAddWeakSubject}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/20 text-amber-300 text-xs font-bold hover:bg-amber-500/30 transition-colors"
                  >
                    + Add
                  </button>
                </div>
                {/* Weak Tags */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {formWeakSubjects.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 flex items-center space-x-1.5"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveWeakSubject(tag)}
                        className="text-amber-400 hover:text-white"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Strong / Familiar Subjects */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300">
                  Strong / Familiar Subjects (For light spaced maintenance):
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={formStrongInput}
                    onChange={(e) => setFormStrongInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddStrongSubject();
                      }
                    }}
                    placeholder="Type topic and press Enter"
                    className="flex-1 bg-slate-900/90 border border-white/10 rounded-2xl py-2 px-3.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                  />
                  <button
                    type="button"
                    onClick={handleAddStrongSubject}
                    className="px-3.5 py-2 rounded-xl bg-white/10 text-slate-300 text-xs font-bold hover:bg-white/20 transition-colors"
                  >
                    + Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {formStrongSubjects.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] px-2.5 py-1 rounded-xl bg-slate-800 border border-white/10 text-slate-300 flex items-center space-x-1.5"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveStrongSubject(tag)}
                        className="text-slate-400 hover:text-white"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Target Goal / Score */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Target Outcome / Performance Goal
                </label>
                <input
                  type="text"
                  value={formGoal}
                  onChange={(e) => setFormGoal(e.target.value)}
                  placeholder="e.g., Score 95%+ with fast problem-solving speed"
                  className="w-full bg-slate-900/90 border border-white/10 rounded-2xl py-2 px-3.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div className="pt-4 border-t border-white/10 flex justify-between items-center shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isGenerating || !formExamName.trim()}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center space-x-2 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>Generating with Gemini AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 fill-slate-950" />
                      <span>Generate Personalized Plan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
