import React, { useState, useEffect } from 'react';
import { 
  Zap, 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  Trophy, 
  ArrowRight, 
  RotateCcw, 
  Lightbulb, 
  Flame, 
  Sparkles, 
  Timer,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Brain,
  BookmarkPlus,
  Compass,
  GraduationCap,
  Award,
  AlertCircle,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AdaptiveQuestion, QuizResult, UserProfile, LearningMode, Flashcard } from '../types';
import { aiService } from '../services/aiService';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';

interface AdaptiveQuizArenaProps {
  profile: UserProfile | null;
  onAwardXP: (amount: number, minutes?: number) => void;
  onLaunchSocratic?: (topic: string, seedPrompt?: string) => void;
  onNavigate?: (mode: LearningMode) => void;
}

const QUIZ_TOPICS = [
  'Deep Learning & Neural Architectures',
  'Quantum Computing & Entanglement',
  'Microeconomics & Game Theory',
  'Cellular Respiration & Bioenergetics',
  'Distributed Systems & Consensus',
  'Cognitive Psychology & Heuristics'
];

type QuizMode = 'standard' | 'sprint' | 'survival';

interface DifficultyMetadata {
  level: number;
  name: string;
  bloom: string;
  badgeColor: string;
  barColor: string;
  textColor: string;
  borderColor: string;
  description: string;
}

const DIFFICULTY_MAP: Record<number, DifficultyMetadata> = {
  1: {
    level: 1,
    name: 'Foundational Recall',
    bloom: 'Recall',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    barColor: 'bg-emerald-500',
    textColor: 'text-emerald-400',
    borderColor: 'border-emerald-500/30',
    description: 'Core definitions, elementary invariants, and terminology.'
  },
  2: {
    level: 2,
    name: 'Conceptual Understanding',
    bloom: 'Conceptual',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    barColor: 'bg-cyan-500',
    textColor: 'text-cyan-400',
    borderColor: 'border-cyan-500/30',
    description: 'Relational comprehension, causal chains, and mental models.'
  },
  3: {
    level: 3,
    name: 'Applied Problem-Solving',
    bloom: 'Application',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    barColor: 'bg-blue-500',
    textColor: 'text-blue-400',
    borderColor: 'border-blue-500/30',
    description: 'Real-world scenarios, constraint calculations, and diagnostics.'
  },
  4: {
    level: 4,
    name: 'Multi-Variable Synthesis',
    bloom: 'Synthesis',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    barColor: 'bg-purple-500',
    textColor: 'text-purple-400',
    borderColor: 'border-purple-500/30',
    description: 'Boundary conditions, non-linear edge cases, and cross-domain trade-offs.'
  },
  5: {
    level: 5,
    name: 'Grandmaster Critical Frontier',
    bloom: 'Critical Evaluation',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    barColor: 'bg-amber-500',
    textColor: 'text-amber-400',
    borderColor: 'border-amber-500/30',
    description: 'First-principles proofs, failure mode triage, and frontier critique.'
  }
};

export const AdaptiveQuizArena: React.FC<AdaptiveQuizArenaProps> = ({
  profile,
  onAwardXP,
  onLaunchSocratic,
  onNavigate,
}) => {
  const [selectedTopic, setSelectedTopic] = useState('Deep Learning & Neural Architectures');
  const [customTopic, setCustomTopic] = useState('');
  const [quizMode, setQuizMode] = useState<QuizMode>('standard');
  const [targetDifficulty, setTargetDifficulty] = useState<number>(3);
  
  // Active Assessment State
  const [questions, setQuestions] = useState<AdaptiveQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);
  const [isAdaptingNext, setIsAdaptingNext] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  
  // CAT IRT Ability & Metrics Engine
  const [abilityTheta, setAbilityTheta] = useState<number>(1400); // ELO Rating
  const [comboStreak, setComboStreak] = useState<number>(0);
  const [strikesLeft, setStrikesLeft] = useState<number>(3);
  const [score, setScore] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(45);
  const [savedCardId, setSavedCardId] = useState<string | null>(null);
  
  // Real-time Adaptation Notification
  const [recentAdaptation, setRecentAdaptation] = useState<{
    direction: 'up' | 'down' | 'maintain';
    oldLevel: number;
    newLevel: number;
    reason: string;
  } | null>(null);

  // Trajectory History
  const [answersHistory, setAnswersHistory] = useState<{
    question: AdaptiveQuestion;
    userChoice: number;
    isCorrect: boolean;
    difficultyLevel: number;
    timeSpentSeconds: number;
    abilityAfter: number;
  }[]>([]);

  const maxQuestions = quizMode === 'standard' ? 5 : (quizMode === 'sprint' ? 8 : 20);

  // Timer countdown
  useEffect(() => {
    if (questions.length === 0 || isAnswered || quizFinished || isAdaptingNext) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleTimeExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [questions, isAnswered, quizFinished, currentIdx, isAdaptingNext]);

  const handleTimeExpired = () => {
    if (isAnswered) return;
    setIsAnswered(true);
    sound.playClick();
    const q = questions[currentIdx];
    
    // Penalize ability on timeout
    const newTheta = Math.max(800, abilityTheta - 35);
    setAbilityTheta(newTheta);
    
    const newHistory = [
      ...answersHistory,
      {
        question: q,
        userChoice: -1,
        isCorrect: false,
        difficultyLevel: q.difficulty,
        timeSpentSeconds: 45,
        abilityAfter: newTheta
      }
    ];
    setAnswersHistory(newHistory);
    setComboStreak(0);

    if (quizMode === 'survival') {
      const nextStrikes = strikesLeft - 1;
      setStrikesLeft(nextStrikes);
      if (nextStrikes <= 0) {
        finishQuiz(newHistory);
        return;
      }
    }

    // Step down difficulty on timeout
    const nextDiff = Math.max(1, q.difficulty - 1);
    setTargetDifficulty(nextDiff);
    setRecentAdaptation({
      direction: 'down',
      oldLevel: q.difficulty,
      newLevel: nextDiff,
      reason: 'Time expired: Calibrated down to scaffold foundational confidence.'
    });
  };

  // Start Adaptive Quiz
  const startQuiz = async (topicToUse?: string, initialLevel: number = 3) => {
    const topic = topicToUse || (customTopic.trim() ? customTopic.trim() : selectedTopic);
    setSelectedTopic(topic);
    setIsLoadingInitial(true);
    setQuizFinished(false);
    setCurrentIdx(0);
    setScore(0);
    setComboStreak(0);
    setStrikesLeft(3);
    setAbilityTheta(1400 + (initialLevel - 3) * 150);
    setAnswersHistory([]);
    setSelectedOption(null);
    setIsAnswered(false);
    setShowHint(false);
    setRecentAdaptation(null);
    setSavedCardId(null);
    setTimeLeft(45);
    setTargetDifficulty(initialLevel);
    sound.playClick();

    try {
      // Generate initial adaptive batch or seed question
      const generated = await aiService.generateAdaptiveQuiz(topic, initialLevel, 3);
      if (generated && generated.length > 0) {
        setQuestions(generated);
      }
    } catch (err) {
      console.error('Failed to initialize adaptive quiz:', err);
    } finally {
      setIsLoadingInitial(false);
    }
  };

  const handleSelectOption = (idx: number) => {
    if (isAnswered || !questions[currentIdx]) return;
    setSelectedOption(idx);
    setIsAnswered(true);

    const q = questions[currentIdx];
    const isCorrect = idx === q.correctIndex;
    const timeSpent = Math.max(1, 45 - timeLeft);

    let nextDifficulty = q.difficulty;
    let nextTheta = abilityTheta;
    let adaptationDirection: 'up' | 'down' | 'maintain' = 'maintain';
    let adaptationMessage = '';

    if (isCorrect) {
      sound.playSuccess();
      const streakBonus = comboStreak >= 2 ? (comboStreak >= 4 ? 2.0 : 1.5) : 1.0;
      const speedBonus = Math.floor(timeLeft / 4);
      const points = Math.round((25 * q.difficulty * streakBonus) + speedBonus);
      
      setScore(prev => prev + points);
      setComboStreak(prev => prev + 1);
      onAwardXP(points, 1);

      // Adaptive IRT Theta ELO adjustment (+25 to +60 based on difficulty)
      const eloGain = Math.round(20 + (q.difficulty * 8) + (timeLeft > 25 ? 10 : 0));
      nextTheta = Math.min(2600, abilityTheta + eloGain);
      setAbilityTheta(nextTheta);

      // Adaptive Difficulty Engine: Scale up if accurate
      if (q.difficulty < 5) {
        nextDifficulty = (q.difficulty + 1);
        adaptationDirection = 'up';
        adaptationMessage = `Mastery confirmed at Level ${q.difficulty}! Ramping up to Level ${nextDifficulty} (${DIFFICULTY_MAP[nextDifficulty].bloom}) for deeper challenge.`;
      } else {
        adaptationDirection = 'maintain';
        adaptationMessage = `Exceptional Grandmaster accuracy! Maintaining Level 5 Critical Frontier.`;
      }
    } else {
      sound.playClick();
      setComboStreak(0);
      onAwardXP(5, 1);

      // Adaptive IRT Theta adjustment
      const eloLoss = Math.round(15 + ((6 - q.difficulty) * 6));
      nextTheta = Math.max(800, abilityTheta - eloLoss);
      setAbilityTheta(nextTheta);

      if (quizMode === 'survival') {
        const nextStrikes = strikesLeft - 1;
        setStrikesLeft(nextStrikes);
        if (nextStrikes <= 0) {
          const updatedHistory = [
            ...answersHistory,
            {
              question: q,
              userChoice: idx,
              isCorrect: false,
              difficultyLevel: q.difficulty,
              timeSpentSeconds: timeSpent,
              abilityAfter: nextTheta
            }
          ];
          setAnswersHistory(updatedHistory);
          finishQuiz(updatedHistory);
          return;
        }
      }

      // Adaptive Difficulty Engine: Scaffold down on mistake to rebuild foundation
      if (q.difficulty > 1) {
        nextDifficulty = (q.difficulty - 1);
        adaptationDirection = 'down';
        adaptationMessage = `Calibrating down to Level ${nextDifficulty} (${DIFFICULTY_MAP[nextDifficulty].bloom}) for diagnostic scaffolding and prerequisite reinforcement.`;
      } else {
        adaptationDirection = 'maintain';
        adaptationMessage = `Reinforcing Level 1 Foundational Recall concepts before escalating.`;
      }
    }

    setTargetDifficulty(nextDifficulty);
    setRecentAdaptation({
      direction: adaptationDirection,
      oldLevel: q.difficulty,
      newLevel: nextDifficulty,
      reason: adaptationMessage
    });

    const updatedHistory = [
      ...answersHistory,
      {
        question: q,
        userChoice: idx,
        isCorrect,
        difficultyLevel: q.difficulty,
        timeSpentSeconds: timeSpent,
        abilityAfter: nextTheta
      }
    ];
    setAnswersHistory(updatedHistory);
  };

  const handleNextQuestion = async () => {
    sound.playClick();
    const nextQuestionNumber = currentIdx + 2;

    // Check if max questions reached for mode
    if (nextQuestionNumber > maxQuestions) {
      finishQuiz(answersHistory);
      return;
    }

    // Check if we need to dynamically generate the next question
    if (currentIdx >= questions.length - 1) {
      setIsAdaptingNext(true);
      const lastAnswer = answersHistory[answersHistory.length - 1];
      const delta: 'increase' | 'decrease' | 'maintain' = 
        targetDifficulty > (lastAnswer?.difficultyLevel || 3) ? 'increase' 
        : (targetDifficulty < (lastAnswer?.difficultyLevel || 3) ? 'decrease' : 'maintain');

      try {
        const nextQ = await aiService.generateAdaptiveNextQuestion({
          topic: selectedTopic,
          targetDifficulty,
          performanceDelta: delta,
          lastQuestionTopic: lastAnswer?.question.question,
          lastQuestionWasCorrect: lastAnswer?.isCorrect,
          questionNumber: nextQuestionNumber,
          learnerAbilityTheta: abilityTheta
        });

        setQuestions(prev => [...prev, nextQ]);
        setCurrentIdx(prev => prev + 1);
        setSelectedOption(null);
        setIsAnswered(false);
        setShowHint(false);
        setSavedCardId(null);
        setTimeLeft(45);
      } catch (err) {
        console.error('Failed to generate adaptive next question:', err);
      } finally {
        setIsAdaptingNext(false);
      }
    } else {
      setCurrentIdx(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
      setShowHint(false);
      setSavedCardId(null);
      setTimeLeft(45);
    }
  };

  const handleSaveAsFlashcard = async (q: AdaptiveQuestion) => {
    if (!profile?.uid || savedCardId === q.id) return;
    try {
      sound.playSuccess();
      const newCard: Flashcard = {
        id: `card_quiz_${Date.now()}`,
        userId: profile.uid,
        topic: selectedTopic,
        front: q.question,
        back: `${q.options[q.correctIndex]}\n\n💡 ${q.explanation}`,
        keyConcept: `${q.bloomsCategory} Concept (Level ${q.difficulty})`,
        hint: q.hint,
        interval: 1,
        repetition: 0,
        easeFactor: 2.5,
        dueDate: new Date().toISOString().split('T')[0],
        history: []
      };
      await storageService.saveFlashcard(newCard);
      setSavedCardId(q.id);
      onAwardXP(15, 1);
    } catch (err) {
      console.error('Failed to save flashcard:', err);
    }
  };

  const finishQuiz = async (historyToUse = answersHistory) => {
    setQuizFinished(true);
    sound.playLevelUp();
    confetti({
      particleCount: 100,
      spread: 80,
      origin: { y: 0.6 }
    });

    const correctCount = historyToUse.filter(a => a.isCorrect).length;
    const totalQ = historyToUse.length || 1;
    const percentage = Math.round((correctCount / totalQ) * 100);
    const peakDifficulty = historyToUse.length > 0 ? Math.max(...historyToUse.map(a => a.difficultyLevel)) : targetDifficulty;
    
    // Group accuracy by difficulty level
    const accuracyByDiff: Record<string, { correct: number; total: number }> = {};
    for (let d = 1; d <= 5; d++) {
      const atDiff = historyToUse.filter(a => a.difficultyLevel === d);
      if (atDiff.length > 0) {
        accuracyByDiff[`Level ${d}`] = {
          correct: atDiff.filter(a => a.isCorrect).length,
          total: atDiff.length
        };
      }
    }

    const trajectory = historyToUse.map(a => a.difficultyLevel);

    const result: QuizResult = {
      id: `quiz_${Date.now()}`,
      userId: profile?.uid || 'guest',
      topic: selectedTopic,
      score,
      totalQuestions: totalQ,
      percentage,
      accuracyByDifficulty: accuracyByDiff,
      xpEarned: score,
      completedAt: new Date().toISOString(),
      diagnosticAdvice: percentage >= 80 
        ? `Superb mastery frontier! You sustained high accuracy across Level ${peakDifficulty} (${DIFFICULTY_MAP[peakDifficulty]?.name || 'Advanced'}) scenarios.`
        : (percentage >= 50
          ? `Solid conceptual baseline. Reinforce Level 4 multi-variable synthesis and edge cases to push past Level 3.`
          : `Good calibration run! Review prerequisite definitions and foundational mechanics to rebuild synthesis speed.`),
      strengths: historyToUse.filter(a => a.isCorrect).map(a => a.question.bloomsCategory),
      weakAreas: historyToUse.filter(a => !a.isCorrect).map(a => a.question.bloomsCategory),
      difficultyTrajectory: trajectory,
      finalEstimatedAbility: abilityTheta,
      highestDifficultyCleared: peakDifficulty
    };

    if (profile?.uid) {
      await storageService.saveQuizResult(result);
    }
  };

  const getAbilityTier = (theta: number) => {
    if (theta >= 2100) return { title: 'Grandmaster Frontier', color: 'text-amber-400', badge: 'bg-amber-500/20 border-amber-500/30 text-amber-300' };
    if (theta >= 1800) return { title: 'Master Specialist', color: 'text-purple-400', badge: 'bg-purple-500/20 border-purple-500/30 text-purple-300' };
    if (theta >= 1500) return { title: 'Advanced Practitioner', color: 'text-blue-400', badge: 'bg-blue-500/20 border-blue-500/30 text-blue-300' };
    if (theta >= 1200) return { title: 'Proficient Scholar', color: 'text-cyan-400', badge: 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300' };
    return { title: 'Foundational Apprentice', color: 'text-emerald-400', badge: 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300' };
  };

  const currentQ = questions[currentIdx];
  const currentDiffMeta = currentQ ? (DIFFICULTY_MAP[currentQ.difficulty] || DIFFICULTY_MAP[3]) : DIFFICULTY_MAP[targetDifficulty];
  const abilityTier = getAbilityTier(abilityTheta);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fadeIn">
      {/* Top Banner & Control Deck */}
      <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 relative overflow-hidden backdrop-blur-xl shadow-2xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-purple-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-inner">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
                <h1 className="text-xl font-bold text-white tracking-tight">Adaptive Quiz Arena</h1>
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  Item Response Theory (CAT)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Dynamic difficulty scaling: questions get harder on correct answers and scaffold down on mistakes to find your true mastery boundary.
              </p>
            </div>
          </div>

          {/* Mode & Restart Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-white/5 border border-white/10 p-1 rounded-2xl flex items-center space-x-1">
              <button
                onClick={() => {
                  sound.playClick();
                  setQuizMode('standard');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  quizMode === 'standard' ? 'bg-cyan-500 text-slate-950 shadow-md font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Diagnostic (5Q)
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  setQuizMode('sprint');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  quizMode === 'sprint' ? 'bg-purple-500 text-white shadow-md font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sprint (8Q)
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  setQuizMode('survival');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  quizMode === 'survival' ? 'bg-amber-500 text-slate-950 shadow-md font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Survival (3 Strikes)
              </button>
            </div>

            <button
              onClick={() => startQuiz(selectedTopic, targetDifficulty)}
              disabled={isLoadingInitial || isAdaptingNext}
              className="px-4 py-2 rounded-2xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{questions.length > 0 ? 'Restart' : 'Launch Arena'}</span>
            </button>
          </div>
        </div>

        {/* Topic Selector & Custom Search */}
        <div className="pt-4 border-t border-white/5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2 overflow-x-auto pb-1 max-w-full">
              <span className="text-[11px] font-mono uppercase font-bold text-cyan-400 whitespace-nowrap mr-1">
                Preset Topics:
              </span>
              {QUIZ_TOPICS.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setSelectedTopic(t);
                    setCustomTopic('');
                    startQuiz(t, targetDifficulty);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    selectedTopic === t && !customTopic && !quizFinished
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_12px_rgba(34,211,238,0.2)] font-bold'
                      : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Custom Topic Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (customTopic.trim()) {
                  startQuiz(customTopic.trim(), targetDifficulty);
                }
              }}
              className="flex items-center space-x-2 shrink-0"
            >
              <input
                type="text"
                placeholder="Or enter any custom topic..."
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 w-48 sm:w-60"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer"
              >
                Go
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Arena Content Body */}
      {isLoadingInitial ? (
        <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-16 text-center shadow-2xl backdrop-blur-xl space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="w-16 h-16 border-3 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
            <Brain className="w-6 h-6 text-cyan-400 absolute inset-0 m-auto animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Calibrating Item Response Theory Matrix...</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Preparing dynamic difficulty taxonomy on "{selectedTopic}" across Bloom's Taxonomy spectrum.
            </p>
          </div>
        </div>
      ) : quizFinished ? (
        /* Comprehensive Post-Quiz CAT Mastery Report */
        <div className="bg-slate-900/70 border border-white/10 rounded-3xl p-8 shadow-2xl backdrop-blur-xl space-y-8 animate-fadeIn max-w-4xl mx-auto">
          {/* Header Summary */}
          <div className="text-center space-y-3 pb-6 border-b border-white/10">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-500/20 via-cyan-500/20 to-purple-500/20 border border-amber-500/30 text-amber-300 flex items-center justify-center mx-auto text-2xl shadow-[0_0_20px_rgba(245,158,11,0.2)]">
              🏆
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-white tracking-tight">Adaptive Arena Benchmark Complete</h2>
              <p className="text-xs text-slate-400">Diagnostic performance curve for <strong className="text-white">{selectedTopic}</strong></p>
            </div>

            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full border border-white/10 bg-white/5">
              <span className="text-xs text-slate-400">Estimated Ability Tier:</span>
              <span className={`text-xs font-mono font-bold ${abilityTier.color}`}>
                {abilityTier.title} ({abilityTheta} ELO)
              </span>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Total Score</div>
              <div className="text-2xl font-bold text-cyan-400 font-mono mt-1">{score} XP</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Earned & credited</div>
            </div>
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Accuracy</div>
              <div className="text-2xl font-bold text-blue-400 font-mono mt-1">
                {answersHistory.length > 0 
                  ? Math.round((answersHistory.filter(a => a.isCorrect).length / answersHistory.length) * 100)
                  : 0}%
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {answersHistory.filter(a => a.isCorrect).length}/{answersHistory.length} correct
              </div>
            </div>
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Peak Difficulty</div>
              <div className="text-2xl font-bold text-amber-400 font-mono mt-1">
                Lvl {answersHistory.length > 0 ? Math.max(...answersHistory.map(a => a.difficultyLevel)) : targetDifficulty}/5
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Highest level cleared</div>
            </div>
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Ability Rating</div>
              <div className="text-2xl font-bold text-purple-400 font-mono mt-1">
                {abilityTheta}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">IRT Theta Score</div>
            </div>
          </div>

          {/* Difficulty Trajectory Visualizer */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Adaptive Difficulty Progression Curve</h4>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Questions dynamically scaled per answer
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 overflow-x-auto py-2">
              {answersHistory.map((item, idx) => {
                const diffMeta = DIFFICULTY_MAP[item.difficultyLevel] || DIFFICULTY_MAP[3];
                return (
                  <div key={idx} className="flex-1 min-w-[70px] flex flex-col items-center space-y-2">
                    <div className="text-[10px] font-mono text-slate-400">Q{idx + 1}</div>
                    <div 
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-xs border transition-all ${
                        item.isCorrect 
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                          : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                      }`}
                    >
                      L{item.difficultyLevel}
                    </div>
                    <div className="flex items-center space-x-1">
                      {item.isCorrect ? (
                        <span className="text-[10px] text-emerald-400 flex items-center">
                          <Check className="w-3 h-3 mr-0.5" /> Pass
                        </span>
                      ) : (
                        <span className="text-[10px] text-rose-400 flex items-center">
                          <XCircle className="w-3 h-3 mr-0.5" /> Miss
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] text-slate-500 truncate max-w-[65px]">{diffMeta.bloom}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Diagnostic Action Hub */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-5 space-y-2">
              <div className="flex items-center space-x-2 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <h5 className="text-xs font-bold uppercase tracking-wider">Identified Strengths</h5>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Demonstrated strong reasoning in:{' '}
                <strong className="text-emerald-300">
                  {Array.from(new Set(answersHistory.filter(a => a.isCorrect).map(a => a.question.bloomsCategory))).join(', ') || 'Foundational Recall'}
                </strong>
              </p>
            </div>

            <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-5 space-y-2">
              <div className="flex items-center space-x-2 text-rose-400">
                <AlertCircle className="w-4 h-4" />
                <h5 className="text-xs font-bold uppercase tracking-wider">Target Weak Areas</h5>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Misconceptions detected in:{' '}
                <strong className="text-rose-300">
                  {Array.from(new Set(answersHistory.filter(a => !a.isCorrect).map(a => a.question.bloomsCategory))).join(', ') || 'None! Flawless run.'}
                </strong>
              </p>
            </div>
          </div>

          {/* Question Breakdown List */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Question-by-Question Pedagogical Review</h4>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {answersHistory.map((item, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl border text-xs space-y-2 ${
                    item.isCorrect 
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-100'
                      : 'bg-rose-950/20 border-rose-500/30 text-rose-100'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center space-x-2">
                      {item.isCorrect ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                      <span className="text-white">Q{idx + 1}: {item.question.question}</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900/80 text-slate-300 font-mono border border-white/10 shrink-0 ml-2">
                      Lvl {item.difficultyLevel} • {item.question.bloomsCategory}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-300 pl-6 space-y-1">
                    <p><strong className="text-slate-200">Correct Answer:</strong> {item.question.options[item.question.correctIndex]}</p>
                    <p className="text-slate-400 leading-relaxed">{item.question.explanation}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-white/10">
            <button
              onClick={() => startQuiz(selectedTopic, targetDifficulty)}
              className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer flex items-center space-x-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retake Adaptive Challenge</span>
            </button>

            {onLaunchSocratic && (
              <button
                onClick={() => {
                  sound.playClick();
                  onLaunchSocratic(
                    selectedTopic,
                    `I just completed an adaptive quiz on ${selectedTopic} and want to diagnose my weak areas in ${
                      answersHistory.filter(a => !a.isCorrect).map(a => a.question.bloomsCategory).join(', ') || 'synthesis & boundary cases'
                    }. Let's examine the first principles together.`
                  );
                }}
                className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/20 cursor-pointer flex items-center space-x-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Fix Weak Areas with AI Tutor</span>
              </button>
            )}
          </div>
        </div>
      ) : currentQ ? (
        /* Active Adaptive Testing Canvas */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Quiz Area (8 Cols) */}
          <div className="lg:col-span-8 space-y-4">
            {/* Real-time Dynamic Adaptation Notification Pill */}
            {recentAdaptation && (
              <div 
                className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 animate-fadeIn ${
                  recentAdaptation.direction === 'up'
                    ? 'bg-purple-950/40 border-purple-500/30 text-purple-200'
                    : (recentAdaptation.direction === 'down'
                      ? 'bg-blue-950/40 border-blue-500/30 text-blue-200'
                      : 'bg-cyan-950/40 border-cyan-500/30 text-cyan-200')
                }`}
              >
                <div className="flex items-center space-x-2">
                  {recentAdaptation.direction === 'up' ? (
                    <TrendingUp className="w-4 h-4 text-purple-400 shrink-0" />
                  ) : (recentAdaptation.direction === 'down' ? (
                    <TrendingDown className="w-4 h-4 text-blue-400 shrink-0" />
                  ) : (
                    <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
                  ))}
                  <span className="font-semibold">{recentAdaptation.reason}</span>
                </div>

                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-950/60 border border-white/10 shrink-0">
                  Lvl {recentAdaptation.newLevel}/5
                </span>
              </div>
            )}

            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-7 shadow-2xl backdrop-blur-xl relative">
              {/* Question Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/5">
                <div className="flex items-center space-x-2">
                  <span className={`text-[10px] uppercase font-mono font-bold px-2.5 py-1 rounded-lg border ${currentDiffMeta.badgeColor}`}>
                    Level {currentQ.difficulty}/5 • {currentDiffMeta.name}
                  </span>
                  <span className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-white/5 text-slate-300 border border-white/5">
                    Bloom's: {currentQ.bloomsCategory}
                  </span>
                </div>

                {/* Status & Countdown */}
                <div className="flex items-center space-x-3 text-xs font-mono">
                  {quizMode === 'survival' && (
                    <span className="flex items-center space-x-1 text-rose-400 font-bold bg-rose-500/10 px-2.5 py-1 rounded-xl border border-rose-500/20">
                      <span>Strikes:</span>
                      <span>{'❤️'.repeat(strikesLeft)}</span>
                    </span>
                  )}

                  {comboStreak >= 2 && (
                    <span className="flex items-center space-x-1 text-amber-400 font-bold bg-amber-500/10 px-2.5 py-1 rounded-xl border border-amber-500/20 animate-pulse">
                      <Flame className="w-3.5 h-3.5 fill-amber-400" />
                      <span>{comboStreak}x Streak</span>
                    </span>
                  )}

                  <span className={`flex items-center space-x-1.5 px-3 py-1 rounded-xl font-bold ${
                    timeLeft <= 10 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse' : 'bg-white/5 text-slate-300 border border-white/10'
                  }`}>
                    <Timer className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{timeLeft}s</span>
                  </span>
                </div>
              </div>

              {/* Dynamic Difficulty Spectrum Bar */}
              <div className="my-4 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>Difficulty Spectrum</span>
                  <span className={currentDiffMeta.textColor}>Level {currentQ.difficulty} of 5</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 h-1.5">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <div
                      key={lvl}
                      className={`rounded-full transition-all duration-300 ${
                        lvl <= currentQ.difficulty
                          ? DIFFICULTY_MAP[lvl].barColor
                          : 'bg-white/10'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Question Text */}
              <div className="my-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-cyan-400">
                    Question #{currentIdx + 1} {quizMode !== 'survival' ? `of ${maxQuestions}` : ''}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    CAT Calibration Active
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-1.5 leading-snug">
                  {currentQ.question}
                </h2>
              </div>

              {/* Options */}
              <div className="space-y-3">
                {currentQ.options.map((option, optIdx) => {
                  let optStyle = 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200';
                  
                  if (isAnswered) {
                    if (optIdx === currentQ.correctIndex) {
                      optStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-lg shadow-emerald-500/15';
                    } else if (selectedOption === optIdx) {
                      optStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                    } else {
                      optStyle = 'bg-slate-950/40 border-white/5 text-slate-500 opacity-50';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      onClick={() => handleSelectOption(optIdx)}
                      disabled={isAnswered || isAdaptingNext}
                      className={`w-full text-left p-4 rounded-2xl border transition-all duration-200 flex items-start space-x-3.5 text-xs sm:text-sm font-medium cursor-pointer ${optStyle}`}
                    >
                      <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold font-mono ${
                        isAnswered && optIdx === currentQ.correctIndex
                          ? 'bg-emerald-500 text-slate-950'
                          : isAnswered && selectedOption === optIdx
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/10 text-slate-300'
                      }`}>
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="flex-1 pt-0.5 leading-relaxed">{option}</span>
                      {isAnswered && optIdx === currentQ.correctIndex && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      )}
                      {isAnswered && selectedOption === optIdx && optIdx !== currentQ.correctIndex && (
                        <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Explanation & Socratic Reflection (Revealed on Answer) */}
              {isAnswered && (
                <div className="mt-6 pt-5 border-t border-white/10 space-y-4 animate-fadeIn">
                  {/* Pedagogical Explanation */}
                  <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/10 text-xs text-slate-200 space-y-1.5">
                    <div className="font-bold text-cyan-400 flex items-center space-x-1.5">
                      <Lightbulb className="w-4 h-4" />
                      <span>Pedagogical Analysis & Why Distractors Fail</span>
                    </div>
                    <p className="leading-relaxed text-slate-300">{currentQ.explanation}</p>
                  </div>

                  {/* Socratic Metacognitive Reflection */}
                  {currentQ.socraticReflection && (
                    <div className="p-4 rounded-2xl bg-purple-950/20 border border-purple-500/30 text-xs text-purple-200 space-y-1">
                      <span className="font-bold text-purple-300 flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                        <span>Socratic Metacognitive Inquiry:</span>
                      </span>
                      <p className="italic text-[11px] text-purple-200/90 leading-relaxed">
                        "{currentQ.socraticReflection}"
                      </p>
                    </div>
                  )}

                  {/* Quick Action Tools: Save to Cards + AI Tutor */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleSaveAsFlashcard(currentQ)}
                        disabled={savedCardId === currentQ.id}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                          savedCardId === currentQ.id
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                        }`}
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{savedCardId === currentQ.id ? 'Card Saved to Deck!' : 'Save as Active Recall Card'}</span>
                      </button>

                      {onLaunchSocratic && (
                        <button
                          onClick={() => {
                            sound.playClick();
                            onLaunchSocratic(
                              selectedTopic,
                              `I need help exploring this concept from the quiz: "${currentQ.question}" (Difficulty Level ${currentQ.difficulty}). Can we discuss why ${currentQ.options[currentQ.correctIndex]} is true from first principles?`
                            );
                          }}
                          className="px-3.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                          <span>AI Tutor Deep Dive</span>
                        </button>
                      )}
                    </div>

                    <button
                      onClick={handleNextQuestion}
                      disabled={isAdaptingNext}
                      className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center space-x-1.5 shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50"
                    >
                      {isAdaptingNext ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                          <span>Adapting Next Question...</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {currentIdx + 1 < maxQuestions ? 'Next Question (Adaptive)' : 'View Diagnostic Report'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Cols: Live Telemetry, Hint & Trajectory Minimap */}
          <div className="lg:col-span-4 space-y-6">
            {/* Live Ability Meter (IRT Theta / ELO) */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/5">
                <div className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">Live Ability Rating</span>
                </div>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${abilityTier.badge}`}>
                  {abilityTier.title}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-slate-400">Estimated ELO Rating</span>
                  <span className="text-2xl font-bold font-mono text-white">{abilityTheta}</span>
                </div>

                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>Current XP Score</span>
                  <span className="font-mono font-bold text-cyan-400">{score} XP</span>
                </div>

                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>Questions Cleared</span>
                  <span className="font-mono font-bold text-slate-200">
                    {answersHistory.length} / {maxQuestions}
                  </span>
                </div>
              </div>
            </div>

            {/* Live Difficulty Trajectory Minimap */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                  <Layers className="w-4 h-4 text-purple-400" />
                  <span>Adaptive Trajectory</span>
                </span>
                <span className="text-[10px] text-slate-500 font-mono">Live</span>
              </div>

              {answersHistory.length === 0 ? (
                <p className="text-[11px] text-slate-400 py-2">
                  Answering questions will plot your real-time difficulty progression curve here.
                </p>
              ) : (
                <div className="space-y-2">
                  {answersHistory.map((h, i) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-white/5">
                      <span className="text-slate-400 font-mono">Q{i + 1}</span>
                      <span className="text-[11px] font-mono text-slate-300">
                        Level {h.difficultyLevel} ({h.question.bloomsCategory})
                      </span>
                      {h.isCorrect ? (
                        <span className="text-emerald-400 font-bold font-mono text-[11px] flex items-center">
                          <Check className="w-3 h-3 mr-0.5" /> +{Math.round(25 * h.difficultyLevel)}
                        </span>
                      ) : (
                        <span className="text-rose-400 font-bold font-mono text-[11px]">
                          Miss
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Scaffolding Hint Accordion */}
            <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center space-x-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-400" />
                  <span>Scaffolding Hint</span>
                </span>
                {!isAnswered && (
                  <button
                    onClick={() => {
                      sound.playClick();
                      setShowHint(!showHint);
                    }}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                  >
                    {showHint ? 'Hide' : 'Reveal Clue'}
                  </button>
                )}
              </div>

              {showHint || isAnswered ? (
                <div className="text-xs text-slate-300 bg-slate-950/60 p-3.5 rounded-2xl border border-amber-500/20 leading-relaxed animate-fadeIn">
                  💡 {currentQ.hint}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Stuck? Reveal the conceptual scaffold without score penalty.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="bg-slate-900/60 border border-white/10 rounded-3xl p-12 text-center shadow-2xl backdrop-blur-xl space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto shadow-[0_0_12px_rgba(34,211,238,0.2)]">
            <Zap className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Ready for Computerized Adaptive Testing?</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Select a preset topic or type your subject above to start an AI-calibrated assessment that reacts to your performance in real time.
            </p>
          </div>
          <button
            onClick={() => startQuiz()}
            className="px-6 py-2.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            Start Assessment
          </button>
        </div>
      )}
    </div>
  );
};
