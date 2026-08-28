import React, { useState, useEffect, useRef } from 'react';
import { 
  FileCheck2, 
  Timer, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  Flag, 
  RotateCcw, 
  Sparkles, 
  BookmarkPlus, 
  TrendingUp, 
  Award, 
  ChevronRight, 
  ChevronLeft, 
  Layers, 
  Clock, 
  ShieldAlert, 
  BarChart3, 
  ArrowRight,
  Maximize2,
  ListFilter,
  Check,
  Zap,
  GraduationCap,
  BookOpen,
  History,
  Info,
  Sliders,
  Flame
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { 
  UserProfile, 
  LearningMode, 
  SimulatedExam, 
  ExamQuestion, 
  ExamSection, 
  ExamSubmissionResult, 
  ExamPresetType,
  Flashcard 
} from '../types';
import { aiService } from '../services/aiService';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';

interface ExamSimulatorArenaProps {
  profile: UserProfile | null;
  onAwardXP: (amount: number, minutes?: number) => void;
  onLaunchSocratic?: (topic: string, seedPrompt?: string) => void;
  onNavigate?: (mode: LearningMode) => void;
}

const PRESET_EXAMS: {
  id: ExamPresetType;
  title: string;
  badge: string;
  duration: number;
  questionsCount: number;
  description: string;
  defaultTopic: string;
  icon: string;
  allowNegative: boolean;
}[] = [
  {
    id: 'mock_final',
    title: 'University / Final Mock Exam',
    badge: 'Standard Final',
    duration: 30,
    questionsCount: 12,
    description: 'Balanced distribution across foundational axioms, applied calculations, and boundary synthesis.',
    defaultTopic: 'Deep Learning & Neural Architectures',
    icon: '🎓',
    allowNegative: true
  },
  {
    id: 'competitive_stem',
    title: 'Competitive STEM Olympiad',
    badge: 'High Rigor',
    duration: 45,
    questionsCount: 15,
    description: 'High-stress analytical problem solving, edge-case triage, and non-linear constraint derivations.',
    defaultTopic: 'Quantum Mechanics & Wavepacket Dynamics',
    icon: '⚡',
    allowNegative: true
  },
  {
    id: 'medical_usmle',
    title: 'Medical / Clinical Vignette',
    badge: 'Diagnostic Reasoning',
    duration: 35,
    questionsCount: 12,
    description: 'Multi-step clinical case presentations, pathophysiological cascades, and differential diagnoses.',
    defaultTopic: 'Cardiovascular Pathophysiology & Pharmacology',
    icon: '🩺',
    allowNegative: true
  },
  {
    id: 'standardized_aptitude',
    title: 'Standardized GRE / Aptitude',
    badge: 'Speed & Precision',
    duration: 25,
    questionsCount: 10,
    description: 'Fast-paced quantitative comparisons, data sufficiency, and critical logical deduction.',
    defaultTopic: 'Microeconomics & Game Theory Equilibria',
    icon: '📊',
    allowNegative: false
  }
];

export const ExamSimulatorArena: React.FC<ExamSimulatorArenaProps> = ({
  profile,
  onAwardXP,
  onLaunchSocratic,
  onNavigate,
}) => {
  // Navigation tabs in Exam Arena
  const [activeTab, setActiveTab] = useState<'launcher' | 'active_exam' | 'results' | 'history'>('launcher');
  
  // Setup & Configuration
  const [selectedPreset, setSelectedPreset] = useState<ExamPresetType>('mock_final');
  const [examTopic, setExamTopic] = useState('Deep Learning & Neural Architectures');
  const [customDuration, setCustomDuration] = useState(30);
  const [customQuestionCount, setCustomQuestionCount] = useState(12);
  const [allowNegativeMarking, setAllowNegativeMarking] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  // Active Exam State
  const [currentExam, setCurrentExam] = useState<SimulatedExam | null>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number | number[] | string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [secondsRemaining, setSecondsRemaining] = useState<number>(1800);
  const [examStartedAt, setExamStartedAt] = useState<number>(0);
  const [tabSwitchesCount, setTabSwitchesCount] = useState<number>(0);
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>('all');

  // Completed Result State
  const [latestResult, setLatestResult] = useState<ExamSubmissionResult | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect' | 'flagged' | 'correct'>('all');
  const [pastResults, setPastResults] = useState<ExamSubmissionResult[]>([]);
  const [savedCardIds, setSavedCardIds] = useState<Record<string, boolean>>({});

  // Question time tracking
  const questionStartTimeRef = useRef<number>(Date.now());
  const questionTimeSpentRef = useRef<Record<string, number>>({});

  // Load past exam history on mount
  useEffect(() => {
    if (profile?.uid) {
      storageService.getExamSubmissionResults(profile.uid).then(results => {
        setPastResults(results);
      });
    }
  }, [profile?.uid]);

  // Tab switch / focus loss proctor tracker during active exam
  useEffect(() => {
    if (activeTab !== 'active_exam' || !currentExam) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchesCount(prev => prev + 1);
        sound.playClick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeTab, currentExam]);

  // Exam Countdown Timer
  useEffect(() => {
    if (activeTab !== 'active_exam' || !currentExam) return;

    const timer = setInterval(() => {
      setSecondsRemaining(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeTab, currentExam, userAnswers, flaggedQuestions]);

  // Track time spent per question
  useEffect(() => {
    if (activeTab !== 'active_exam' || !currentExam) return;
    questionStartTimeRef.current = Date.now();

    return () => {
      if (currentExam && currentExam.questions[activeQuestionIdx]) {
        const qId = currentExam.questions[activeQuestionIdx].id;
        const timeSpent = Math.round((Date.now() - questionStartTimeRef.current) / 1000);
        questionTimeSpentRef.current[qId] = (questionTimeSpentRef.current[qId] || 0) + timeSpent;
      }
    };
  }, [activeQuestionIdx, activeTab, currentExam]);

  // Start / Generate Exam
  const handleLaunchExam = async (topicToUse?: string, presetToUse?: ExamPresetType) => {
    const topic = topicToUse || examTopic.trim();
    const preset = presetToUse || selectedPreset;
    const matchedPreset = PRESET_EXAMS.find(p => p.id === preset);
    const duration = matchedPreset ? matchedPreset.duration : customDuration;
    const qCount = matchedPreset ? matchedPreset.questionsCount : customQuestionCount;
    const allowNeg = matchedPreset ? matchedPreset.allowNegative : allowNegativeMarking;

    setIsGenerating(true);
    sound.playClick();

    try {
      const exam = await aiService.generateSimulatedExam({
        topic,
        examType: preset,
        durationMinutes: duration,
        totalQuestionsCount: qCount,
        allowNegative: allowNeg,
        difficultyFocus: preset === 'competitive_stem' ? 'rigorous_olympiad' : 'balanced'
      });

      setCurrentExam(exam);
      setUserAnswers({});
      setFlaggedQuestions({});
      setSecondsRemaining(exam.durationMinutes * 60);
      setActiveQuestionIdx(0);
      setTabSwitchesCount(0);
      setExamStartedAt(Date.now());
      questionTimeSpentRef.current = {};
      questionStartTimeRef.current = Date.now();
      setActiveTab('active_exam');
      setShowSubmitModal(false);
      sound.playSuccess();
    } catch (err) {
      console.error('Failed to generate simulated exam:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAnswer = (qId: string, optionIdx: number) => {
    sound.playClick();
    setUserAnswers(prev => ({
      ...prev,
      [qId]: optionIdx
    }));
  };

  const handleToggleFlag = (qId: string) => {
    sound.playClick();
    setFlaggedQuestions(prev => ({
      ...prev,
      [qId]: !prev[qId]
    }));
  };

  const handleClearAnswer = (qId: string) => {
    sound.playClick();
    setUserAnswers(prev => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
  };

  // Submit Exam and Calculate Diagnostic Performance
  const handleSubmitExam = async (autoSubmitted = false) => {
    if (!currentExam) return;
    sound.playLevelUp();
    setShowSubmitModal(false);

    confetti({
      particleCount: 120,
      spread: 90,
      origin: { y: 0.6 }
    });

    const timeTaken = Math.max(1, Math.round((Date.now() - examStartedAt) / 1000));
    let rawScore = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;

    const questionAnalysis = currentExam.questions.map(q => {
      const userResp = userAnswers[q.id];
      const timeSpent = questionTimeSpentRef.current[q.id] || 15;
      const isAttempted = userResp !== undefined && userResp !== null;

      let isCorrect = false;
      let scoreAwarded = 0;

      if (!isAttempted) {
        unattemptedCount++;
        scoreAwarded = 0;
      } else {
        if (typeof q.correctAnswer === 'number') {
          isCorrect = userResp === q.correctAnswer;
        } else if (Array.isArray(q.correctAnswer)) {
          isCorrect = Array.isArray(userResp) && 
            userResp.length === q.correctAnswer.length && 
            userResp.every(v => (q.correctAnswer as number[]).includes(v));
        } else {
          isCorrect = String(userResp).trim().toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
        }

        if (isCorrect) {
          correctCount++;
          scoreAwarded = q.marks || 4;
        } else {
          incorrectCount++;
          scoreAwarded = -(q.negativeMarks || (currentExam.markingScheme.allowNegative ? 1 : 0));
        }
      }

      rawScore += scoreAwarded;

      return {
        questionId: q.id,
        userResponse: isAttempted ? userResp : null,
        isCorrect,
        scoreAwarded,
        timeSpentSeconds: timeSpent,
        flaggedForReview: !!flaggedQuestions[q.id]
      };
    });

    const totalMarks = currentExam.totalMarks || (currentExam.questions.length * 4);
    const percentage = Math.max(0, Math.round((rawScore / totalMarks) * 100));

    // Sectional analysis
    const sectionalPerformance = currentExam.sections.map(sec => {
      const secQuestions = currentExam.questions.filter(q => q.sectionId === sec.id);
      const secAnalysis = questionAnalysis.filter(qa => secQuestions.some(sq => sq.id === qa.questionId));
      
      const secCorrect = secAnalysis.filter(a => a.isCorrect).length;
      const secAttempted = secAnalysis.filter(a => a.userResponse !== null).length;
      const secScore = secAnalysis.reduce((acc, a) => acc + a.scoreAwarded, 0);
      const secTime = secAnalysis.reduce((acc, a) => acc + a.timeSpentSeconds, 0);
      const secTotalMarks = secQuestions.reduce((acc, q) => acc + (q.marks || 4), 0);

      return {
        sectionId: sec.id,
        sectionTitle: sec.title,
        totalQuestions: secQuestions.length,
        attempted: secAttempted,
        correct: secCorrect,
        incorrect: secAttempted - secCorrect,
        totalMarks: secTotalMarks,
        marksEarned: secScore,
        accuracy: secAttempted > 0 ? Math.round((secCorrect / secAttempted) * 100) : 0,
        timeSpentSeconds: secTime
      };
    });

    // Estimate Percentile (Standard normal distribution curve model)
    const percentile = Math.min(99, Math.max(12, Math.round(
      percentage >= 90 ? 95 + (percentage - 90) * 0.4 :
      (percentage >= 75 ? 80 + (percentage - 75) * 1.0 :
      (percentage >= 50 ? 50 + (percentage - 50) * 1.2 : percentage * 0.9))
    )));

    // Grade Determination
    let grade = 'Need Review';
    if (percentage >= 90) grade = 'A+ (Exemplary)';
    else if (percentage >= 80) grade = 'A (Mastery)';
    else if (percentage >= 70) grade = 'B+ (Proficient)';
    else if (percentage >= 60) grade = 'B (Competent)';
    else if (percentage >= 50) grade = 'C (Foundational)';

    // Strengths & Weak Areas
    const strengths = sectionalPerformance.filter(s => s.accuracy >= 70).map(s => s.sectionTitle);
    const weakAreas = sectionalPerformance.filter(s => s.accuracy < 70).map(s => s.sectionTitle);

    const submissionResult: ExamSubmissionResult = {
      id: `exam_res_${Date.now()}`,
      userId: profile?.uid || 'guest',
      examId: currentExam.id,
      examTitle: currentExam.title,
      topic: currentExam.topic,
      examType: currentExam.examType,
      durationMinutes: currentExam.durationMinutes,
      timeTakenSeconds: timeTaken,
      totalQuestions: currentExam.questions.length,
      attemptedCount: currentExam.questions.length - unattemptedCount,
      correctCount,
      incorrectCount,
      unattemptedCount,
      score: rawScore,
      totalMarks,
      percentage,
      estimatedPercentile: percentile,
      grade,
      accuracy: (correctCount + incorrectCount) > 0 ? Math.round((correctCount / (correctCount + incorrectCount)) * 100) : 0,
      sectionalPerformance,
      questionAnalysis,
      strengths: strengths.length > 0 ? strengths : ['Conceptual Foundations'],
      weakAreas: weakAreas.length > 0 ? weakAreas : ['None detected'],
      diagnosticSummary: percentage >= 80 
        ? `Exceptional exam performance! You achieved an estimated ${percentile}th percentile with high rigor under time constraints.`
        : (percentage >= 55 
          ? `Solid baseline execution. Review high-yield distractor rationale and time pacing in ${weakAreas[0] || 'synthesis sections'}.`
          : `Diagnostic calibration complete. Focus on prerequisite invariants and eliminate rushed negative penalty guesses.`),
      proctorNotes: {
        tabSwitches: tabSwitchesCount,
        submittedPrematurely: autoSubmitted
      },
      completedAt: new Date().toISOString()
    };

    setLatestResult(submissionResult);
    setActiveTab('results');
    setPastResults(prev => [submissionResult, ...prev]);

    // Award XP based on marks
    const xpReward = Math.max(50, rawScore * 5);
    onAwardXP(xpReward, Math.round(timeTaken / 60));

    // Save to Firestore & local cache
    if (profile?.uid) {
      await storageService.saveExamSubmissionResult(submissionResult);
    }
  };

  const handleSaveMissedToDeck = async (q: ExamQuestion) => {
    if (!profile?.uid || savedCardIds[q.id]) return;
    try {
      sound.playSuccess();
      const newCard: Flashcard = {
        id: `card_exam_${Date.now()}`,
        userId: profile.uid,
        topic: q.subjectTopic || currentExam?.topic || examTopic,
        front: q.question,
        back: `${typeof q.correctAnswer === 'number' && q.options ? q.options[q.correctAnswer] : q.correctAnswer}\n\n💡 ${q.explanation}`,
        keyConcept: `${q.sectionTitle} (${q.difficulty.toUpperCase()})`,
        hint: q.hint,
        interval: 1,
        repetition: 0,
        easeFactor: 2.5,
        dueDate: new Date().toISOString().split('T')[0],
        history: []
      };

      await storageService.saveFlashcard(newCard);
      setSavedCardIds(prev => ({ ...prev, [q.id]: true }));
      onAwardXP(20, 1);
    } catch (err) {
      console.error('Failed to save flashcard:', err);
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const currentQ = currentExam?.questions[activeQuestionIdx];
  const currentSection = currentExam?.sections.find(s => s.id === currentQ?.sectionId);
  const isQuestionAnswered = (qId: string) => userAnswers[qId] !== undefined && userAnswers[qId] !== null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fadeIn">
      {/* ----------------- 1. TOP HEADER NAVIGATION ----------------- */}
      <div className="bg-slate-900/70 border border-white/10 rounded-3xl p-6 relative overflow-hidden backdrop-blur-xl shadow-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500/20 via-blue-600/20 to-purple-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-inner">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-indigo-400 animate-pulse shadow-[0_0_10px_rgba(99,102,241,0.8)]" />
                <h1 className="text-xl font-bold text-white tracking-tight">Exam Mode Simulation Arena</h1>
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Timed Proctor & Distribution Engine
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Simulate authentic high-stakes examinations with strict countdown timers, sectional weight distributions, negative marking penalties, and psychometric score reports.
              </p>
            </div>
          </div>

          {/* Arena Mode Switcher */}
          <div className="flex items-center space-x-2 bg-white/5 border border-white/10 p-1 rounded-2xl">
            <button
              onClick={() => {
                sound.playClick();
                setActiveTab('launcher');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeTab === 'launcher' ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Exam Config</span>
            </button>

            {currentExam && (
              <button
                onClick={() => {
                  sound.playClick();
                  setActiveTab('active_exam');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                  activeTab === 'active_exam' ? 'bg-indigo-500 text-white shadow-md animate-pulse' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                <span>Live Exam</span>
              </button>
            )}

            {latestResult && (
              <button
                onClick={() => {
                  sound.playClick();
                  setActiveTab('results');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                  activeTab === 'results' ? 'bg-cyan-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Score Report</span>
              </button>
            )}

            <button
              onClick={() => {
                sound.playClick();
                setActiveTab('history');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeTab === 'history' ? 'bg-purple-500 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Past Exams ({pastResults.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* ----------------- 2. TAB: LAUNCHER & CONFIGURATION SUITE ----------------- */}
      {activeTab === 'launcher' && (
        <div className="space-y-6">
          {/* Preset Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {PRESET_EXAMS.map((preset) => {
              const isSelected = selectedPreset === preset.id;
              return (
                <div
                  key={preset.id}
                  onClick={() => {
                    sound.playClick();
                    setSelectedPreset(preset.id);
                    setExamTopic(preset.defaultTopic);
                    setCustomDuration(preset.duration);
                    setCustomQuestionCount(preset.questionsCount);
                    setAllowNegativeMarking(preset.allowNegative);
                  }}
                  className={`p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                    isSelected
                      ? 'bg-gradient-to-b from-indigo-950/60 to-slate-900/90 border-indigo-500 shadow-xl shadow-indigo-500/10 scale-[1.02]'
                      : 'bg-slate-900/60 hover:bg-slate-900/80 border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{preset.icon}</span>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                        isSelected ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-white/5 text-slate-400 border-white/5'
                      }`}>
                        {preset.badge}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white tracking-tight">{preset.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{preset.description}</p>
                  </div>

                  <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-300">
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3 h-3 text-indigo-400" />
                      <span>{preset.duration} Mins</span>
                    </span>
                    <span>{preset.questionsCount} Questions</span>
                    <span className={preset.allowNegative ? 'text-amber-400' : 'text-emerald-400'}>
                      {preset.allowNegative ? '+4 / -1 Mark' : '+4 / 0 Mark'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Custom Configuration Deck */}
          <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/5">
              <div className="flex items-center space-x-2.5">
                <Sliders className="w-5 h-5 text-indigo-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Exam Parameters & Syllabus Specification</h3>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                AI Powered Psychometric Engine
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Topic & Distribution */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase font-mono tracking-wider">
                    Exam Topic / Syllabus Specification
                  </label>
                  <input
                    type="text"
                    value={examTopic}
                    onChange={(e) => setExamTopic(e.target.value)}
                    placeholder="e.g. AP Calculus BC, Organic Chemistry, Microeconomics, USMLE Step 1..."
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400 transition-all"
                  />
                </div>

                {/* Preset Quick Topics */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Deep Learning & Neural Architectures',
                    'Quantum Computing & Superposition',
                    'Cellular Respiration & Bioenergetics',
                    'Microeconomics & Nash Equilibrium',
                    'Distributed Consensus & Raft/Paxos',
                    'USMLE Pharmacology & Pharmacokinetics'
                  ].map((t) => (
                    <button
                      key={t}
                      onClick={() => setExamTopic(t)}
                      className={`text-[11px] px-3 py-1 rounded-xl transition-all cursor-pointer ${
                        examTopic === t
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold'
                          : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/5'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* Simulated Section Distribution Preview */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                    <span className="flex items-center space-x-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Simulated 3-Section Distribution</span>
                    </span>
                    <span className="font-mono text-indigo-400">100% Comprehensive</span>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-400">
                    <div className="flex justify-between">
                      <span>• Section A: Conceptual Invariants & Terminology</span>
                      <span className="font-mono text-slate-300">40% weight</span>
                    </div>
                    <div className="flex justify-between">
                      <span>• Section B: Analytical Diagnostics & Application</span>
                      <span className="font-mono text-slate-300">40% weight</span>
                    </div>
                    <div className="flex justify-between">
                      <span>• Section C: Boundary Synthesis & Problem Solving</span>
                      <span className="font-mono text-slate-300">20% weight</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Timer, Question Count, Negative Marking */}
              <div className="space-y-5">
                {/* Duration Slider */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 uppercase font-mono tracking-wider">
                      Strict Exam Duration
                    </label>
                    <span className="text-xs font-mono font-bold text-indigo-400">{customDuration} Minutes</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[15, 30, 45, 60].map((mins) => (
                      <button
                        key={mins}
                        onClick={() => setCustomDuration(mins)}
                        className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          customDuration === mins
                            ? 'bg-indigo-500 text-white shadow-md'
                            : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/5'
                        }`}
                      >
                        {mins} min
                      </button>
                    ))}
                  </div>
                </div>

                {/* Question Count */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-300 uppercase font-mono tracking-wider">
                      Number of Exam Questions
                    </label>
                    <span className="text-xs font-mono font-bold text-indigo-400">{customQuestionCount} Questions</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[8, 12, 16, 20].map((cnt) => (
                      <button
                        key={cnt}
                        onClick={() => setCustomQuestionCount(cnt)}
                        className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          customQuestionCount === cnt
                            ? 'bg-indigo-500 text-white shadow-md'
                            : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-white/5'
                        }`}
                      >
                        {cnt} Qs
                      </button>
                    ))}
                  </div>
                </div>

                {/* Negative Marking Toggle */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                      <span>Negative Marking Penalty Scheme</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {allowNegativeMarking 
                        ? '+4 marks for correct, -1 mark deduction for incorrect guesses.' 
                        : 'Standard scoring (+4 marks correct, 0 penalty for incorrect).'}
                    </p>
                  </div>
                  <button
                    onClick={() => setAllowNegativeMarking(!allowNegativeMarking)}
                    className={`w-12 h-6 rounded-full transition-all relative p-0.5 cursor-pointer ${
                      allowNegativeMarking ? 'bg-amber-500' : 'bg-slate-700'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-all transform ${
                      allowNegativeMarking ? 'translate-x-6' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Launch Exam CTA */}
            <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-xs text-slate-400 flex items-center space-x-2">
                <Info className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Timer begins immediately upon entry. Proctor safeguards will track focus loss and auto-submit upon time expiry.</span>
              </div>

              <button
                onClick={() => handleLaunchExam()}
                disabled={isGenerating || !examTopic.trim()}
                className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-blue-500 to-purple-600 hover:opacity-90 disabled:opacity-50 text-white font-bold text-sm shadow-xl shadow-indigo-500/25 transition-all flex items-center justify-center space-x-2 cursor-pointer shrink-0"
              >
                {isGenerating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Compiling Standardized Paper...</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="w-4 h-4" />
                    <span>Enter Exam Simulation</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- 3. TAB: ACTIVE EXAM SIMULATION ARENA ----------------- */}
      {activeTab === 'active_exam' && currentExam && currentQ && (
        <div className="space-y-6">
          {/* Top Proctor Bar */}
          <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-5 shadow-2xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold">
                {activeQuestionIdx + 1}
              </div>
              <div>
                <h2 className="text-sm font-bold text-white truncate max-w-xs sm:max-w-md">
                  {currentExam.title}
                </h2>
                <div className="flex items-center space-x-2 text-[10px] text-slate-400 font-mono mt-0.5">
                  <span className="text-indigo-400 font-bold">{currentSection?.title || 'Section'}</span>
                  <span>•</span>
                  <span>{currentExam.questions.length} Questions Total</span>
                </div>
              </div>
            </div>

            {/* Countdown & Status Indicators */}
            <div className="flex items-center space-x-3">
              {/* Tab Switches Proctor Notice */}
              {tabSwitchesCount > 0 && (
                <span className="flex items-center space-x-1 text-rose-400 text-xs font-mono bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{tabSwitchesCount} Focus Loss Event{tabSwitchesCount > 1 ? 's' : ''}</span>
                </span>
              )}

              {/* Strict Countdown Timer */}
              <div className={`flex items-center space-x-2 px-4 py-2 rounded-2xl font-mono font-bold text-sm shadow-lg border transition-all ${
                secondsRemaining <= 300 
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 animate-pulse shadow-rose-500/20' 
                  : (secondsRemaining <= 600 ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-slate-950/80 border-white/10 text-white')
              }`}>
                <Timer className="w-4 h-4 text-indigo-400" />
                <span>{formatTimer(secondsRemaining)}</span>
              </div>

              {/* Final Submit Button */}
              <button
                onClick={() => setShowSubmitModal(true)}
                className="px-5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
              >
                Submit Paper
              </button>
            </div>
          </div>

          {/* Main Question & Navigation Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 Cols: Main Question View */}
            <div className="lg:col-span-8 space-y-4">
              <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-6 relative">
                {/* Question Section & Marks Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/5">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono uppercase font-bold px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {currentQ.sectionTitle}
                    </span>
                    <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg border ${
                      currentQ.difficulty === 'hard' 
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' 
                        : (currentQ.difficulty === 'medium' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30')
                    }`}>
                      {currentQ.difficulty.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 text-[11px] font-mono">
                    <span className="text-emerald-400 font-bold">+{currentQ.marks || 4} Marks</span>
                    {currentExam.markingScheme.allowNegative && (
                      <span className="text-rose-400 font-bold">-{currentQ.negativeMarks || 1} Penalty</span>
                    )}
                  </div>
                </div>

                {/* Question Prompt */}
                <div className="space-y-2">
                  <span className="text-[11px] font-mono text-indigo-400 font-bold uppercase tracking-wider">
                    Question {activeQuestionIdx + 1} of {currentExam.questions.length}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white leading-relaxed">
                    {currentQ.question}
                  </h2>
                </div>

                {/* Option Choices */}
                <div className="space-y-3 pt-2">
                  {currentQ.options?.map((optionText, optIdx) => {
                    const isSelected = userAnswers[currentQ.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleSelectAnswer(currentQ.id, optIdx)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start space-x-3.5 cursor-pointer text-xs sm:text-sm ${
                          isSelected
                            ? 'bg-indigo-950/60 border-indigo-500 text-white shadow-lg shadow-indigo-500/15'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold font-mono ${
                          isSelected ? 'bg-indigo-500 text-white' : 'bg-white/10 text-slate-400'
                        }`}>
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="flex-1 pt-0.5 leading-relaxed">{optionText}</span>
                        {isSelected && (
                          <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Action Bar (Previous, Flag, Clear, Next) */}
                <div className="pt-6 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleToggleFlag(currentQ.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                        flaggedQuestions[currentQ.id]
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{flaggedQuestions[currentQ.id] ? 'Flagged for Review' : 'Mark for Review'}</span>
                    </button>

                    {isQuestionAnswered(currentQ.id) && (
                      <button
                        onClick={() => handleClearAnswer(currentQ.id)}
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs font-medium border border-white/5 transition-all cursor-pointer"
                      >
                        Clear Selection
                      </button>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => {
                        sound.playClick();
                        setActiveQuestionIdx(prev => Math.max(0, prev - 1));
                      }}
                      disabled={activeQuestionIdx === 0}
                      className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 text-white text-xs font-bold border border-white/10 flex items-center space-x-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>

                    <button
                      onClick={() => {
                        sound.playClick();
                        if (activeQuestionIdx < currentExam.questions.length - 1) {
                          setActiveQuestionIdx(prev => prev + 1);
                        } else {
                          setShowSubmitModal(true);
                        }
                      }}
                      className="px-5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold shadow-lg shadow-indigo-500/20 flex items-center space-x-1 cursor-pointer"
                    >
                      <span>{activeQuestionIdx < currentExam.questions.length - 1 ? 'Save & Next' : 'Review & Submit'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 4 Cols: Question Navigator Palette & Section Matrix */}
            <div className="lg:col-span-4 space-y-4">
              {/* Question Navigator Palette */}
              <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-5 backdrop-blur-xl shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <div className="flex items-center space-x-2">
                    <ListFilter className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">Question Navigator Palette</h3>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {Object.keys(userAnswers).length}/{currentExam.questions.length} Answered
                  </span>
                </div>

                {/* Section Filter Pills */}
                <div className="flex items-center space-x-1 overflow-x-auto pb-1">
                  <button
                    onClick={() => setSelectedSectionFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                      selectedSectionFilter === 'all' ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    All Sections
                  </button>
                  {currentExam.sections.map((sec, sIdx) => (
                    <button
                      key={sec.id}
                      onClick={() => setSelectedSectionFilter(sec.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                        selectedSectionFilter === sec.id ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      Sec {String.fromCharCode(65 + sIdx)}
                    </button>
                  ))}
                </div>

                {/* Question Grid Matrix */}
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1">
                  {currentExam.questions.map((q, qIdx) => {
                    if (selectedSectionFilter !== 'all' && q.sectionId !== selectedSectionFilter) {
                      return null;
                    }

                    const answered = isQuestionAnswered(q.id);
                    const flagged = !!flaggedQuestions[q.id];
                    const isCurrent = activeQuestionIdx === qIdx;

                    let btnStyle = 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10';
                    if (flagged) {
                      btnStyle = 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold';
                    } else if (answered) {
                      btnStyle = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold shadow-[0_0_10px_rgba(16,185,129,0.15)]';
                    }

                    if (isCurrent) {
                      btnStyle += ' ring-2 ring-indigo-400 ring-offset-2 ring-offset-slate-900 scale-105';
                    }

                    return (
                      <button
                        key={q.id}
                        onClick={() => {
                          sound.playClick();
                          setActiveQuestionIdx(qIdx);
                        }}
                        className={`h-10 rounded-xl border flex items-center justify-center font-mono text-xs transition-all relative cursor-pointer ${btnStyle}`}
                      >
                        <span>{qIdx + 1}</span>
                        {flagged && (
                          <div className="w-1.5 h-1.5 rounded-full bg-amber-400 absolute top-1 right-1" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="pt-3 border-t border-white/5 grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2.5 h-2.5 rounded-md bg-emerald-500/30 border border-emerald-500/50" />
                    <span>Answered ({Object.keys(userAnswers).length})</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2.5 h-2.5 rounded-md bg-white/10 border border-white/20" />
                    <span>Unattempted ({currentExam.questions.length - Object.keys(userAnswers).length})</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2.5 h-2.5 rounded-md bg-amber-500/30 border border-amber-500/50" />
                    <span>Flagged ({Object.values(flaggedQuestions).filter(Boolean).length})</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2.5 h-2.5 rounded-md border-2 border-indigo-400" />
                    <span>Current</span>
                  </div>
                </div>
              </div>

              {/* Exam Rules & Strategy Reminder */}
              <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-5 text-xs text-slate-300 space-y-2">
                <div className="font-bold text-white flex items-center space-x-1.5">
                  <Info className="w-4 h-4 text-indigo-400" />
                  <span>Exam Proctor Reminders</span>
                </div>
                <ul className="space-y-1 text-slate-400 text-[11px] list-disc list-inside">
                  <li>Avoid switching tabs to protect proctor integrity score.</li>
                  <li>Flag ambiguous questions and return after completing high-confidence items.</li>
                  <li>Unattempted questions receive 0 marks (no penalty).</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Submit Confirmation Modal */}
          {showSubmitModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
              <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Confirm Exam Submission?</h3>
                    <p className="text-xs text-slate-400">Once submitted, answers cannot be altered.</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Answered</div>
                    <div className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                      {Object.keys(userAnswers).length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Unanswered</div>
                    <div className="text-lg font-bold text-rose-400 font-mono mt-0.5">
                      {currentExam.questions.length - Object.keys(userAnswers).length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Flagged</div>
                    <div className="text-lg font-bold text-amber-400 font-mono mt-0.5">
                      {Object.values(flaggedQuestions).filter(Boolean).length}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-3 pt-2">
                  <button
                    onClick={() => setShowSubmitModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all cursor-pointer"
                  >
                    Return to Paper
                  </button>
                  <button
                    onClick={() => handleSubmitExam(false)}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    Confirm & Finish
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ----------------- 4. TAB: COMPREHENSIVE SCORE REPORT & SOLUTION REVIEW ----------------- */}
      {activeTab === 'results' && latestResult && currentExam && (
        <div className="bg-slate-900/70 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-8 animate-fadeIn">
          {/* Header Benchmark Overview */}
          <div className="text-center space-y-3 pb-6 border-b border-white/10">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-indigo-500/20 via-blue-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-300 flex items-center justify-center mx-auto text-2xl shadow-[0_0_25px_rgba(99,102,241,0.2)]">
              🏆
            </div>
            <div className="space-y-1">
              <span className="text-[11px] uppercase font-mono font-bold tracking-wider px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Examination Benchmark Complete
              </span>
              <h2 className="text-2xl font-bold text-white tracking-tight mt-2">{latestResult.examTitle}</h2>
              <p className="text-xs text-slate-400">{latestResult.diagnosticSummary}</p>
            </div>
          </div>

          {/* Metric Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Raw Score</div>
              <div className="text-2xl font-bold text-indigo-400 font-mono mt-1">
                {latestResult.score} / {latestResult.totalMarks}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">{latestResult.percentage}% Mark</div>
            </div>

            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Est. Percentile</div>
              <div className="text-2xl font-bold text-purple-400 font-mono mt-1">
                {latestResult.estimatedPercentile}th
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Against cohort model</div>
            </div>

            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Grade Tier</div>
              <div className="text-xl font-bold text-emerald-400 font-mono mt-1">
                {latestResult.grade}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">{latestResult.accuracy}% Accuracy</div>
            </div>

            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Time Taken</div>
              <div className="text-2xl font-bold text-cyan-400 font-mono mt-1">
                {Math.floor(latestResult.timeTakenSeconds / 60)}m {latestResult.timeTakenSeconds % 60}s
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">of {latestResult.durationMinutes}m allotted</div>
            </div>
          </div>

          {/* Sectional Performance Distribution Breakdown */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Sectional Performance Breakdown</h4>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Weighted by Section Marks</span>
            </div>

            <div className="space-y-3">
              {latestResult.sectionalPerformance.map((sec) => (
                <div key={sec.sectionId} className="p-3.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{sec.sectionTitle}</span>
                    <span className="font-mono text-indigo-300 font-bold">
                      {sec.marksEarned} / {sec.totalMarks} Marks ({sec.accuracy}% Accuracy)
                    </span>
                  </div>

                  <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        sec.accuracy >= 75 ? 'bg-emerald-400' : (sec.accuracy >= 50 ? 'bg-amber-400' : 'bg-rose-400')
                      }`}
                      style={{ width: `${Math.max(5, sec.accuracy)}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>{sec.correct} Correct • {sec.incorrect} Incorrect • {sec.totalQuestions - sec.attempted} Skipped</span>
                    <span>Time Spent: {Math.floor(sec.timeSpentSeconds / 60)}m {sec.timeSpentSeconds % 60}s</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Solution & Pedagogical Review Suite */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Comprehensive Solution Review</h4>
                <p className="text-[11px] text-slate-400">Examine pedagogical rationales and save missed items to flashcards.</p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center space-x-1 bg-white/5 border border-white/10 p-1 rounded-xl">
                <button
                  onClick={() => setReviewFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    reviewFilter === 'all' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All ({currentExam.questions.length})
                </button>
                <button
                  onClick={() => setReviewFilter('incorrect')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    reviewFilter === 'incorrect' ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Missed ({latestResult.incorrectCount})
                </button>
                <button
                  onClick={() => setReviewFilter('flagged')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    reviewFilter === 'flagged' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Flagged ({Object.values(flaggedQuestions).filter(Boolean).length})
                </button>
                <button
                  onClick={() => setReviewFilter('correct')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    reviewFilter === 'correct' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Correct ({latestResult.correctCount})
                </button>
              </div>
            </div>

            {/* Question Review List */}
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {currentExam.questions.map((q, idx) => {
                const analysis = latestResult.questionAnalysis.find(a => a.questionId === q.id);
                const isCorrect = analysis?.isCorrect;
                const userChoice = analysis?.userResponse;
                const wasSkipped = userChoice === null;

                if (reviewFilter === 'incorrect' && (isCorrect || wasSkipped)) return null;
                if (reviewFilter === 'correct' && !isCorrect) return null;
                if (reviewFilter === 'flagged' && !flaggedQuestions[q.id]) return null;

                return (
                  <div
                    key={q.id}
                    className={`p-5 rounded-2xl border text-xs space-y-3 ${
                      isCorrect 
                        ? 'bg-emerald-950/20 border-emerald-500/30' 
                        : (wasSkipped ? 'bg-slate-950/40 border-white/10' : 'bg-rose-950/20 border-rose-500/30')
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start space-x-2.5">
                        {isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                        ) : wasSkipped ? (
                          <HelpCircle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-mono text-indigo-400 font-bold">Q{idx + 1}.</span>
                            <span className="font-bold text-white">{q.question}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                            {q.sectionTitle} • {q.difficulty.toUpperCase()} • Time spent: {analysis?.timeSpentSeconds || 0}s
                          </span>
                        </div>
                      </div>

                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                        isCorrect ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                      }`}>
                        {analysis?.scoreAwarded && analysis.scoreAwarded > 0 ? `+${analysis.scoreAwarded}` : (analysis?.scoreAwarded || 0)} Marks
                      </span>
                    </div>

                    {/* Option Choices Breakdown */}
                    <div className="space-y-1.5 pl-7">
                      {q.options?.map((optText, oIdx) => {
                        const isCorrectOpt = oIdx === q.correctAnswer;
                        const isUserOpt = userChoice === oIdx;

                        let optClass = 'bg-white/5 border-transparent text-slate-300';
                        if (isCorrectOpt) {
                          optClass = 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200 font-bold';
                        } else if (isUserOpt && !isCorrectOpt) {
                          optClass = 'bg-rose-500/20 border-rose-500/40 text-rose-200';
                        }

                        return (
                          <div key={oIdx} className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between ${optClass}`}>
                            <div className="flex items-center space-x-2">
                              <span className="font-mono font-bold">{String.fromCharCode(65 + oIdx)}.</span>
                              <span>{optText}</span>
                            </div>
                            {isCorrectOpt && <span className="text-[10px] text-emerald-400 font-mono font-bold">Correct Key</span>}
                            {isUserOpt && !isCorrectOpt && <span className="text-[10px] text-rose-400 font-mono font-bold">Your Choice</span>}
                          </div>
                        );
                      })}
                    </div>

                    {/* Pedagogical Explanation */}
                    <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/5 text-[11px] text-slate-300 space-y-1 pl-7">
                      <strong className="text-indigo-400 block font-mono">Pedagogical Solution Key:</strong>
                      <p className="leading-relaxed text-slate-300">{q.explanation}</p>
                    </div>

                    {/* Actions: Save to Flashcards & Socratic Deep Dive */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 pl-7">
                      <button
                        onClick={() => handleSaveMissedToDeck(q)}
                        disabled={savedCardIds[q.id]}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                          savedCardIds[q.id]
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                        }`}
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{savedCardIds[q.id] ? 'Card Saved to Spaced Deck' : 'Save as Active Recall Card'}</span>
                      </button>

                      {onLaunchSocratic && (
                        <button
                          onClick={() => {
                            sound.playClick();
                            onLaunchSocratic(
                              q.subjectTopic || currentExam.topic,
                              `I just took a simulated exam on ${currentExam.topic} and need help dissecting question #${idx + 1}: "${q.question}". Why is the correct answer "${q.options ? q.options[q.correctAnswer as number] : q.correctAnswer}"?`
                            );
                          }}
                          className="px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-[11px] font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                          <span>Tutor Deep Dive with Socrates AI</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Navigation CTAs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-white/10">
            <button
              onClick={() => {
                sound.playClick();
                setActiveTab('launcher');
              }}
              className="px-6 py-2.5 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs shadow-lg shadow-indigo-500/20 transition-all cursor-pointer flex items-center space-x-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Configure New Mock Exam</span>
            </button>

            {onNavigate && (
              <button
                onClick={() => {
                  sound.playClick();
                  onNavigate('planner');
                }}
                className="px-6 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/10 transition-all cursor-pointer flex items-center space-x-2"
              >
                <span>Sync with Study Planner</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ----------------- 5. TAB: PAST EXAM HISTORY ----------------- */}
      {activeTab === 'history' && (
        <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-white/5">
            <div className="flex items-center space-x-2.5">
              <History className="w-5 h-5 text-indigo-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Simulated Exam History & Trajectory</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {pastResults.length} Past Papers Logged
            </span>
          </div>

          {pastResults.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-slate-500">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <p className="text-sm text-slate-300 font-medium">No simulated exams completed yet.</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Launch a mock final or standardized exam simulation to track psychometric scores and sectional mastery over time.
              </p>
              <button
                onClick={() => {
                  sound.playClick();
                  setActiveTab('launcher');
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold shadow-lg shadow-indigo-500/20 cursor-pointer"
              >
                Start Your First Exam Simulation
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {pastResults.map((res) => (
                <div
                  key={res.id}
                  className="p-5 rounded-2xl bg-white/5 border border-white/10 hover:border-indigo-500/40 transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <h4 className="text-sm font-bold text-white">{res.examTitle}</h4>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {res.grade}
                      </span>
                    </div>
                    <div className="flex items-center space-x-3 text-xs text-slate-400 font-mono">
                      <span>Score: <strong className="text-indigo-400">{res.score}/{res.totalMarks}</strong> ({res.percentage}%)</span>
                      <span>•</span>
                      <span>Percentile: <strong className="text-purple-400">{res.estimatedPercentile}th</strong></span>
                      <span>•</span>
                      <span>{new Date(res.completedAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      sound.playClick();
                      setLatestResult(res);
                      setActiveTab('results');
                    }}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 self-start sm:self-auto"
                  >
                    <span>View Score Report</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
