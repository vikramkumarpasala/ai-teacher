import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Brain, 
  Zap, 
  Target, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  ArrowRight, 
  Lightbulb, 
  HelpCircle, 
  BookOpen, 
  Flame, 
  Trophy, 
  Plus, 
  ChevronRight, 
  SlidersHorizontal,
  Clock,
  Layers,
  Award,
  BarChart3,
  Bookmark,
  Share2,
  Check,
  Send,
  Wand2,
  Atom,
  Binary,
  GraduationCap
} from 'lucide-react';
import { 
  UserProfile, 
  PracticeQuestion, 
  PracticeDifficulty, 
  PracticeQuestionFormat, 
  PracticeAttemptRecord,
  PracticeSessionSummary,
  Flashcard
} from '../types';
import { aiService } from '../services/aiService';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';
import { MarkdownRenderer } from './MarkdownRenderer';

interface PracticeGeneratorProps {
  profile: UserProfile;
  onAwardXP: (amount: number, minutesStudied?: number) => void;
  onLaunchSocratic?: (topic: string, initialPrompt?: string) => void;
  onNavigate?: (mode: string) => void;
  initialTopic?: string;
  initialDifficulty?: PracticeDifficulty;
}

const POPULAR_TOPICS = [
  { name: 'Data Structures & Algorithms', icon: '⚡', category: 'CS & Engineering', subtopics: ['Dynamic Programming', 'Graph Traversal', 'Tree Balancing', 'Time Complexity Analysis'] },
  { name: 'Organic Chemistry', icon: '🧪', category: 'Natural Sciences', subtopics: ['Reaction Mechanisms', 'Stereochemistry', 'Spectroscopy NMR', 'Electrophilic Addition'] },
  { name: 'Linear Algebra & Calculus', icon: '📐', category: 'Mathematics', subtopics: ['Eigenvalues & Eigenvectors', 'Vector Spaces', 'Gradient Descent & Jacobians', 'Taylor Expansions'] },
  { name: 'System Design & Scalability', icon: '🏗️', category: 'Software Engineering', subtopics: ['Load Balancing & Caching', 'CAP Theorem', 'Consistent Hashing', 'Database Sharding'] },
  { name: 'Cellular & Molecular Biology', icon: '🧬', category: 'Medicine & Biology', subtopics: ['DNA Replication', 'Signal Transduction', 'Cell Cycle & Mitosis', 'CRISPR Gene Editing'] },
  { name: 'Microeconomics & Game Theory', icon: '📊', category: 'Economics & Business', subtopics: ['Nash Equilibrium', 'Elasticity & Deadweight Loss', 'Monopoly Pricing', 'Information Asymmetry'] },
];

const DIFFICULTY_CONFIG: Record<PracticeDifficulty, { label: string; xp: number; color: string; bg: string; border: string; desc: string }> = {
  easy: {
    label: 'Easy',
    xp: 10,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    desc: 'Fundamental definitions, direct recognition & single-step logic'
  },
  medium: {
    label: 'Medium',
    xp: 20,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/30',
    desc: 'Analytical problems, standard exam-level multi-step applications'
  },
  hard: {
    label: 'Hard',
    xp: 35,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    desc: 'Edge cases, multi-concept synthesis & subtle distractor traps'
  },
  mastery: {
    label: 'Mastery (Extreme)',
    xp: 50,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/30',
    desc: 'PhD / Olympiad tier rigor, counter-intuitive boundary synthesis'
  }
};

export const PracticeGenerator: React.FC<PracticeGeneratorProps> = ({
  profile,
  onAwardXP,
  onLaunchSocratic,
  onNavigate,
  initialTopic,
  initialDifficulty = 'medium'
}) => {
  // Config state
  const [topic, setTopic] = useState<string>(initialTopic || 'Data Structures & Algorithms');
  const [customTopicInput, setCustomTopicInput] = useState<string>('');
  const [subtopic, setSubtopic] = useState<string>('');
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>(initialDifficulty);
  const [format, setFormat] = useState<PracticeQuestionFormat | 'mixed'>('multiple_choice');

  // Generator Queue & State
  const [questionQueue, setQuestionQueue] = useState<PracticeQuestion[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<PracticeQuestion | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPreloading, setIsPreloading] = useState<boolean>(false);
  const [questionNumber, setQuestionNumber] = useState<number>(0);

  // Interaction State
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [textAnswer, setTextAnswer] = useState<string>('');
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showExplanation, setShowExplanation] = useState<boolean>(false);
  const [savedAsCard, setSavedAsCard] = useState<boolean>(false);

  // Session Stats
  const [sessionCorrect, setSessionCorrect] = useState<number>(0);
  const [sessionTotal, setSessionTotal] = useState<number>(0);
  const [currentStreak, setCurrentStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [totalXpEarned, setTotalXpEarned] = useState<number>(0);
  const [recentAttempts, setRecentAttempts] = useState<PracticeAttemptRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'practice' | 'history' | 'settings'>('practice');

  // Timing
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // Timer tick
  useEffect(() => {
    if (isSubmitted || !currentQuestion) return;
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, isSubmitted, currentQuestion]);

  // Load history on mount
  useEffect(() => {
    const loadHistory = async () => {
      const attempts = await storageService.getPracticeAttempts(profile.uid);
      setRecentAttempts(attempts);
    };
    loadHistory();
  }, [profile.uid]);

  // Initial question generation
  useEffect(() => {
    handleGenerateNext(true);
  }, []);

  // Fetch or advance to next question
  const handleGenerateNext = async (isInitial = false) => {
    sound.playClick();
    setSelectedOption(null);
    setTextAnswer('');
    setIsSubmitted(false);
    setIsCorrect(null);
    setShowHint(false);
    setShowExplanation(false);
    setSavedAsCard(false);
    setStartTime(Date.now());
    setElapsedSeconds(0);

    // If we have preloaded items in queue with matching topic & difficulty, use next
    if (!isInitial && questionQueue.length > 0) {
      const nextQ = questionQueue[0];
      setQuestionQueue(prev => prev.slice(1));
      setCurrentQuestion(nextQ);
      setQuestionNumber(prev => prev + 1);

      // Preload more in background if queue is getting low
      if (questionQueue.length <= 1) {
        preloadMoreQuestions();
      }
      return;
    }

    setIsLoading(true);
    try {
      const generated = await aiService.generatePracticeQuestions({
        topic,
        subtopic: subtopic || undefined,
        difficulty,
        format,
        count: 3
      });

      if (generated && generated.length > 0) {
        setCurrentQuestion(generated[0]);
        setQuestionQueue(generated.slice(1));
        setQuestionNumber(prev => prev + 1);
      }
    } catch (err) {
      console.error('Failed to generate practice question:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Background preloader
  const preloadMoreQuestions = async () => {
    if (isPreloading) return;
    setIsPreloading(true);
    try {
      const extra = await aiService.generatePracticeQuestions({
        topic,
        subtopic: subtopic || undefined,
        difficulty,
        format,
        count: 3
      });
      if (extra && extra.length > 0) {
        setQuestionQueue(prev => [...prev, ...extra]);
      }
    } catch (err) {
      console.warn('Preload failed silently:', err);
    } finally {
      setIsPreloading(false);
    }
  };

  // Switch topic or difficulty and regenerate fresh questions
  const handleApplyNewSettings = async (newTopic?: string, newSub?: string, newDiff?: PracticeDifficulty) => {
    const targetTopic = newTopic || topic;
    const targetSub = newSub !== undefined ? newSub : subtopic;
    const targetDiff = newDiff || difficulty;

    setTopic(targetTopic);
    setSubtopic(targetSub);
    setDifficulty(targetDiff);
    setQuestionQueue([]);
    
    setIsLoading(true);
    try {
      const generated = await aiService.generatePracticeQuestions({
        topic: targetTopic,
        subtopic: targetSub || undefined,
        difficulty: targetDiff,
        format,
        count: 3
      });

      if (generated && generated.length > 0) {
        setCurrentQuestion(generated[0]);
        setQuestionQueue(generated.slice(1));
        setSelectedOption(null);
        setTextAnswer('');
        setIsSubmitted(false);
        setIsCorrect(null);
        setShowHint(false);
        setShowExplanation(false);
        setSavedAsCard(false);
        setStartTime(Date.now());
        setElapsedSeconds(0);
      }
    } catch (err) {
      console.error('Error applying new settings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Submission
  const handleSubmitAnswer = async () => {
    if (!currentQuestion || isSubmitted) return;
    
    let correct = false;
    let userVal: string | number | boolean = '';

    if (currentQuestion.format === 'multiple_choice' || currentQuestion.format === 'true_false') {
      if (selectedOption === null) return;
      correct = selectedOption === currentQuestion.correctAnswer;
      userVal = selectedOption;
    } else {
      if (!textAnswer.trim()) return;
      const normalizedUser = textAnswer.trim().toLowerCase();
      const normalizedCorrect = String(currentQuestion.correctAnswer).trim().toLowerCase();
      correct = normalizedUser === normalizedCorrect || normalizedCorrect.includes(normalizedUser);
      userVal = textAnswer.trim();
    }

    setIsSubmitted(true);
    setIsCorrect(correct);
    setShowExplanation(true);

    const timeSpent = Math.max(1, Math.floor((Date.now() - startTime) / 1000));
    const xpReward = correct ? DIFFICULTY_CONFIG[currentQuestion.difficulty].xp : 2;

    if (correct) {
      sound.playSuccess();
      const newStreak = currentStreak + 1;
      setCurrentStreak(newStreak);
      if (newStreak > bestStreak) setBestStreak(newStreak);
      setSessionCorrect(prev => prev + 1);
      setTotalXpEarned(prev => prev + xpReward);
      onAwardXP(xpReward, 2);
    } else {
      sound.playIncorrect();
      setCurrentStreak(0);
      setTotalXpEarned(prev => prev + xpReward);
      onAwardXP(xpReward, 1);
    }

    setSessionTotal(prev => prev + 1);

    // Save attempt record
    const attemptRecord: PracticeAttemptRecord = {
      id: `attempt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      questionId: currentQuestion.id,
      topic: currentQuestion.topic,
      difficulty: currentQuestion.difficulty,
      format: currentQuestion.format,
      question: currentQuestion.question,
      userAnswer: userVal,
      correctAnswer: currentQuestion.correctAnswer,
      isCorrect: correct,
      timeSpentSeconds: timeSpent,
      attemptedAt: new Date().toISOString()
    };

    setRecentAttempts(prev => [attemptRecord, ...prev.slice(0, 49)]);
    await storageService.savePracticeAttempt(profile.uid, attemptRecord);
  };

  // 1-Click Flashcard Creator
  const handleSaveAsFlashcard = async () => {
    if (!currentQuestion) return;
    sound.playClick();
    
    let answerText = '';
    if (currentQuestion.options && typeof currentQuestion.correctAnswer === 'number') {
      answerText = currentQuestion.options[currentQuestion.correctAnswer] || '';
    } else {
      answerText = String(currentQuestion.correctAnswer);
    }

    const newCard: Flashcard = {
      id: `fc_prac_${Date.now()}`,
      userId: profile.uid,
      front: currentQuestion.question,
      back: `${answerText}\n\n**Key Rationale:** ${currentQuestion.explanation}${currentQuestion.formulaOrRule ? `\n\n**Rule/Formula:** ${currentQuestion.formulaOrRule}` : ''}`,
      topic: currentQuestion.topic,
      keyConcept: currentQuestion.subtopic || currentQuestion.topic,
      hint: currentQuestion.hint || undefined,
      dueDate: new Date().toISOString().split('T')[0],
      interval: 1,
      repetition: 0,
      easeFactor: 2.5,
      history: []
    };

    await storageService.saveFlashcard(newCard);
    setSavedAsCard(true);
  };

  // Launch Socrates AI discussion
  const handleLaunchSocraticChat = () => {
    if (!currentQuestion || !onLaunchSocratic) return;
    sound.playClick();
    const promptSeed = currentQuestion.socraticSeedPrompt || 
      `Let's explore this practice problem from ${currentQuestion.topic}: "${currentQuestion.question}". I answered ${isCorrect ? 'correctly' : 'incorrectly'}. Can you test my deep conceptual understanding of the underlying principles?`;
    onLaunchSocratic(currentQuestion.topic, promptSeed);
  };

  const accuracyPct = sessionTotal > 0 ? Math.round((sessionCorrect / sessionTotal) * 100) : 0;
  const currentDiffMeta = DIFFICULTY_CONFIG[difficulty];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Banner / HUD */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 border border-indigo-500/20 rounded-3xl p-6 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400">
                <Wand2 className="w-5 h-5" />
              </div>
              <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold uppercase tracking-wider border border-indigo-500/30">
                Unlimited Practice Generator
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live AI Drill Engine
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Mastery Practice Arena
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Generate unlimited targeted practice questions for any subject with instantaneous pedagogical step-by-step breakdowns and Socratic deep dives.
            </p>
          </div>

          {/* Real-time Session Stat Counters */}
          <div className="flex items-center gap-3 self-start md:self-auto bg-slate-950/60 p-3 rounded-2xl border border-white/10 backdrop-blur-md">
            <div className="px-3 py-1.5 text-center border-r border-white/10">
              <div className="text-xs text-slate-400 font-medium">Solved</div>
              <div className="text-lg font-bold text-white">{sessionTotal}</div>
            </div>
            <div className="px-3 py-1.5 text-center border-r border-white/10">
              <div className="text-xs text-slate-400 font-medium">Accuracy</div>
              <div className={`text-lg font-bold ${accuracyPct >= 70 ? 'text-emerald-400' : accuracyPct >= 40 ? 'text-amber-400' : 'text-slate-300'}`}>
                {accuracyPct}%
              </div>
            </div>
            <div className="px-3 py-1.5 text-center border-r border-white/10">
              <div className="text-xs text-slate-400 font-medium flex items-center justify-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Streak
              </div>
              <div className="text-lg font-bold text-amber-400">{currentStreak}</div>
            </div>
            <div className="px-3 py-1.5 text-center">
              <div className="text-xs text-slate-400 font-medium flex items-center justify-center gap-1">
                <Zap className="w-3.5 h-3.5 text-indigo-400" />
                XP
              </div>
              <div className="text-lg font-bold text-indigo-300">+{totalXpEarned}</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 border-t border-white/10 pt-4">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('practice');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'practice'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Brain className="w-4 h-4" />
            Active Practice Drill
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('settings');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'settings'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Topic & Difficulty Settings
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('history');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'history'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            History ({recentAttempts.length})
          </button>
        </div>
      </div>

      {/* TAB 1: ACTIVE DRILL ARENA */}
      {activeTab === 'practice' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left / Main Question Card (3 cols) */}
          <div className="lg:col-span-3 space-y-5">
            {/* Quick Topic / Difficulty Badge Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 border border-white/5 px-4 py-3 rounded-2xl backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-slate-800 text-white text-xs font-semibold border border-white/10 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
                  {topic}
                </span>
                {subtopic && (
                  <span className="px-2.5 py-1 rounded-xl bg-indigo-950/60 text-indigo-300 text-xs border border-indigo-500/20">
                    {subtopic}
                  </span>
                )}
                <span className={`px-2.5 py-1 rounded-xl text-xs font-semibold uppercase border ${currentDiffMeta.bg} ${currentDiffMeta.color} ${currentDiffMeta.border}`}>
                  {currentDiffMeta.label} (+{currentDiffMeta.xp} XP)
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <div className="flex items-center gap-1 font-mono">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>{elapsedSeconds}s</span>
                </div>
                <button
                  onClick={() => setActiveTab('settings')}
                  className="text-indigo-400 hover:text-indigo-300 underline font-medium"
                >
                  Change Topic
                </button>
              </div>
            </div>

            {/* Main Question Display */}
            <div className="relative bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md">
              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-4 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 animate-spin">
                    <RefreshCw className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Synthesizing High-Yield Practice Problem...</h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm">
                      Calibrating {difficulty.toUpperCase()} difficulty constraints for "{topic}".
                    </p>
                  </div>
                </div>
              ) : currentQuestion ? (
                <div className="space-y-6">
                  {/* Question Header & Prompt */}
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-2">
                      <span>Problem #{questionNumber}</span>
                      <span>Format: {currentQuestion.format.replace('_', ' ').toUpperCase()}</span>
                    </div>
                    <div className="text-base sm:text-lg font-medium text-slate-100 leading-relaxed">
                      <MarkdownRenderer content={currentQuestion.question} />
                    </div>
                  </div>

                  {/* Multiple Choice Options */}
                  {currentQuestion.options && currentQuestion.options.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {currentQuestion.options.map((option, idx) => {
                        const isChosen = selectedOption === idx;
                        const isAnswer = isSubmitted && idx === currentQuestion.correctAnswer;
                        const isWrongChoice = isSubmitted && isChosen && !isCorrect;

                        let cardStyle = 'bg-slate-950/40 border-slate-800 hover:border-indigo-500/40 hover:bg-slate-800/40 text-slate-200';
                        if (isChosen && !isSubmitted) {
                          cardStyle = 'bg-indigo-950/60 border-indigo-500 text-white shadow-md shadow-indigo-500/20';
                        } else if (isAnswer) {
                          cardStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-md shadow-emerald-500/20';
                        } else if (isWrongChoice) {
                          cardStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                        }

                        const optionLetters = ['A', 'B', 'C', 'D', 'E'];

                        return (
                          <div
                            key={idx}
                            onClick={() => {
                              if (isSubmitted) return;
                              sound.playClick();
                              setSelectedOption(idx);
                            }}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${cardStyle} ${isSubmitted ? 'cursor-default' : ''}`}
                          >
                            <span className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 font-mono border ${
                              isChosen && !isSubmitted
                                ? 'bg-indigo-600 text-white border-indigo-400'
                                : isAnswer
                                ? 'bg-emerald-600 text-white border-emerald-400'
                                : isWrongChoice
                                ? 'bg-rose-600 text-white border-rose-400'
                                : 'bg-slate-800 text-slate-400 border-white/10'
                            }`}>
                              {optionLetters[idx] || idx + 1}
                            </span>
                            <div className="text-sm font-normal pt-0.5 flex-1">
                              <MarkdownRenderer content={option} />
                            </div>
                            {isAnswer && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                            {isWrongChoice && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Fill in blank / Numerical Text Input */}
                  {(!currentQuestion.options || currentQuestion.options.length === 0) && (
                    <div className="space-y-3 pt-2">
                      <label className="text-xs text-slate-400 font-medium block">
                        Enter your computed answer or key phrase:
                      </label>
                      <div className="flex gap-3">
                        <input
                          type="text"
                          disabled={isSubmitted}
                          value={textAnswer}
                          onChange={(e) => setTextAnswer(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !isSubmitted && textAnswer.trim()) {
                              handleSubmitAnswer();
                            }
                          }}
                          placeholder="e.g. 42, O(N log N), Mitochondria..."
                          className="flex-1 bg-slate-950/60 border border-slate-800 focus:border-indigo-500 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Progressive Hint Drawer */}
                  {currentQuestion.hint && !isSubmitted && (
                    <div className="pt-1">
                      {!showHint ? (
                        <button
                          onClick={() => {
                            sound.playClick();
                            setShowHint(true);
                          }}
                          className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1.5 font-medium transition-colors"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>Need a subtle nudge? Reveal Hint</span>
                        </button>
                      ) : (
                        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
                          <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Guiding Clue: </span>
                            {currentQuestion.hint}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Submission Action Bar */}
                  {!isSubmitted ? (
                    <div className="pt-4 flex items-center justify-between border-t border-white/5">
                      <button
                        onClick={() => handleGenerateNext()}
                        className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Skip Question
                      </button>

                      <button
                        onClick={handleSubmitAnswer}
                        disabled={
                          currentQuestion.format === 'multiple_choice' || currentQuestion.format === 'true_false'
                            ? selectedOption === null
                            : !textAnswer.trim()
                        }
                        className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-lg shadow-indigo-500/25 transition-all flex items-center gap-2"
                      >
                        <span>Verify Answer</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    /* Detailed Post-Submission Walkthrough */
                    <div className="space-y-5 pt-4 border-t border-white/10 animate-fade-in">
                      {/* Verdict Banner */}
                      <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                        isCorrect 
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' 
                          : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                      }`}>
                        <div className="flex items-center gap-3">
                          {isCorrect ? (
                            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="w-6 h-6 text-rose-400 shrink-0" />
                          )}
                          <div>
                            <div className="text-sm font-bold">
                              {isCorrect ? 'Outstanding Precision!' : 'Conceptual Learning Opportunity'}
                            </div>
                            <div className="text-xs opacity-90 mt-0.5">
                              {isCorrect 
                                ? `Answer verified. +${DIFFICULTY_CONFIG[currentQuestion.difficulty].xp} XP awarded!` 
                                : `Target Solution: Option ${(currentQuestion.options && typeof currentQuestion.correctAnswer === 'number') ? String.fromCharCode(65 + currentQuestion.correctAnswer) : currentQuestion.correctAnswer}`
                              }
                            </div>
                          </div>
                        </div>

                        {isCorrect && currentStreak > 1 && (
                          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold">
                            <Flame className="w-4 h-4 text-amber-400" />
                            {currentStreak} in a row!
                          </div>
                        )}
                      </div>

                      {/* Formula / Rule Box if available */}
                      {currentQuestion.formulaOrRule && (
                        <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 text-xs">
                          <span className="font-bold text-indigo-400 uppercase tracking-wider block mb-1">
                            Core Invariant / Theorem:
                          </span>
                          <span className="font-mono text-sm">{currentQuestion.formulaOrRule}</span>
                        </div>
                      )}

                      {/* Explanation Text */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Pedagogical Rationale
                        </h4>
                        <div className="text-sm text-slate-300 leading-relaxed bg-slate-950/40 p-4 rounded-2xl border border-white/5">
                          <MarkdownRenderer content={currentQuestion.explanation} />
                        </div>
                      </div>

                      {/* Step-by-Step Derivation */}
                      {currentQuestion.stepByStepSolution && currentQuestion.stepByStepSolution.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Step-by-Step Derivation
                          </h4>
                          <div className="space-y-2">
                            {currentQuestion.stepByStepSolution.map((step, sIdx) => (
                              <div key={sIdx} className="flex items-start gap-2.5 text-xs text-slate-300 bg-slate-950/30 p-3 rounded-xl border border-white/5">
                                <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 font-bold flex items-center justify-center shrink-0 text-[10px]">
                                  {sIdx + 1}
                                </span>
                                <div className="pt-0.5">
                                  <MarkdownRenderer content={step} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Why Distractors Fail */}
                      {currentQuestion.whyDistractorsFail && currentQuestion.whyDistractorsFail.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Distractor Analysis & Common Pitfalls
                          </h4>
                          <div className="space-y-1.5">
                            {currentQuestion.whyDistractorsFail.map((failReason, fIdx) => (
                              <div key={fIdx} className="text-xs text-rose-300/90 bg-rose-950/20 p-2.5 rounded-xl border border-rose-500/20 flex items-start gap-2">
                                <span className="text-rose-400 font-bold">•</span>
                                <div>
                                  <MarkdownRenderer content={failReason} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Next Question / Flashcard / Socrates Actions */}
                      <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={handleSaveAsFlashcard}
                            disabled={savedAsCard}
                            className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 disabled:opacity-60 text-xs font-semibold text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 border border-white/10"
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${savedAsCard ? 'text-emerald-400' : 'text-slate-400'}`} />
                            <span>{savedAsCard ? 'Saved to SM-2 Deck' : 'Save to Flashcards'}</span>
                          </button>

                          {onLaunchSocratic && (
                            <button
                              onClick={handleLaunchSocraticChat}
                              className="px-3 py-2 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/50 text-cyan-300 text-xs font-semibold transition-colors flex items-center gap-1.5 border border-cyan-500/30"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Deep Dive with Socrates AI</span>
                            </button>
                          )}
                        </div>

                        <button
                          onClick={() => handleGenerateNext()}
                          className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 ml-auto"
                        >
                          <span>Generate Next Question</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Sidebar: Quick Subject Switcher & Dynamic Tuning (1 col) */}
          <div className="space-y-5">
            {/* Quick Difficulty Elevator */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 shadow-xl backdrop-blur-md">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-400" />
                Adaptive Difficulty
              </h3>

              <div className="space-y-2">
                {(['easy', 'medium', 'hard', 'mastery'] as PracticeDifficulty[]).map((d) => {
                  const cfg = DIFFICULTY_CONFIG[d];
                  const isActive = difficulty === d;
                  return (
                    <button
                      key={d}
                      onClick={() => {
                        sound.playClick();
                        handleApplyNewSettings(undefined, undefined, d);
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all ${
                        isActive
                          ? `${cfg.bg} ${cfg.border} ring-1 ring-indigo-400/50`
                          : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${isActive ? cfg.color : 'text-slate-300'}`}>
                          {cfg.label}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                          +{cfg.xp} XP
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {cfg.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Popular Subject Quick Picks */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 shadow-xl backdrop-blur-md">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                Quick Subject Launch
              </h3>
              <div className="space-y-2">
                {POPULAR_TOPICS.slice(0, 4).map((pop) => (
                  <button
                    key={pop.name}
                    onClick={() => {
                      sound.playClick();
                      handleApplyNewSettings(pop.name, pop.subtopics[0]);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex items-center justify-between ${
                      topic === pop.name
                        ? 'bg-indigo-950/60 border-indigo-500/40 text-indigo-200'
                        : 'bg-slate-950/40 border-white/5 text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <span className="truncate pr-2">{pop.icon} {pop.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Preloaded Queue Indicator */}
            <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-4 text-xs text-slate-400 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <span>AI Cache Queue:</span>
              </div>
              <span className="font-mono text-indigo-300 font-bold">
                {questionQueue.length} pre-generated
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TOPIC & DIFFICULTY SETTINGS */}
      {activeTab === 'settings' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md space-y-6">
            <div>
              <h2 className="text-xl font-bold text-white">Configure Practice Focus</h2>
              <p className="text-xs text-slate-400 mt-1">
                Customize any academic topic, specialized subdiscipline, or cognitive difficulty target.
              </p>
            </div>

            {/* Custom Topic Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Target Topic / Subject
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Quantum Computing, US Constitutional Law, Organic Synthesis..."
                  className="flex-1 bg-slate-950/80 border border-slate-800 focus:border-indigo-500 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Subtopic Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Specific Subtopic / Chapter (Optional)
              </label>
              <input
                type="text"
                value={subtopic}
                onChange={(e) => setSubtopic(e.target.value)}
                placeholder="e.g. Shor's Algorithm, 14th Amendment Due Process, Electrophilic Aromatic Substitution..."
                className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none"
              />
            </div>

            {/* Curated Topic Presets */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Or Select from Popular Curricula
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {POPULAR_TOPICS.map((pop) => (
                  <div
                    key={pop.name}
                    onClick={() => {
                      sound.playClick();
                      setTopic(pop.name);
                      setSubtopic(pop.subtopics[0] || '');
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      topic === pop.name
                        ? 'bg-indigo-950/60 border-indigo-500 text-white shadow-md'
                        : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="text-base mb-1">{pop.icon}</div>
                    <div className="text-xs font-bold">{pop.name}</div>
                    <div className="text-[10px] text-slate-500 mt-1">{pop.category}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Difficulty Selector */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Cognitive Difficulty Level
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(['easy', 'medium', 'hard', 'mastery'] as PracticeDifficulty[]).map((d) => {
                  const cfg = DIFFICULTY_CONFIG[d];
                  const isSelected = difficulty === d;
                  return (
                    <div
                      key={d}
                      onClick={() => {
                        sound.playClick();
                        setDifficulty(d);
                      }}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? `${cfg.bg} ${cfg.border} ring-2 ring-indigo-500/50`
                          : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-bold ${isSelected ? cfg.color : 'text-slate-300'}`}>
                          {cfg.label}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                          +{cfg.xp} XP
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{cfg.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Format Selection */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Question Format
              </label>
              <div className="flex flex-wrap gap-3">
                {[
                  { id: 'multiple_choice', label: 'Multiple Choice (4 Options)' },
                  { id: 'true_false', label: 'True / False Conceptual' },
                  { id: 'numerical', label: 'Numerical & Exact Input' },
                  { id: 'mixed', label: 'Mixed Hybrid' }
                ].map((fmt) => (
                  <button
                    key={fmt.id}
                    onClick={() => {
                      sound.playClick();
                      setFormat(fmt.id as any);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      format === fmt.id
                        ? 'bg-indigo-600 text-white border-indigo-400 shadow-md'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Apply & Launch */}
            <div className="pt-4 border-t border-white/10 flex justify-end">
              <button
                onClick={() => {
                  sound.playClick();
                  setActiveTab('practice');
                  handleApplyNewSettings();
                }}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
              >
                <span>Save & Start Practice Drill</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRACTICE HISTORY & ATTEMPTS */}
      {activeTab === 'history' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">Practice Log & Performance History</h2>
                <p className="text-xs text-slate-400">Review your past practice drills and accuracy trends.</p>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                Total Logged: {recentAttempts.length}
              </span>
            </div>

            {recentAttempts.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No practice questions recorded yet. Complete questions in the active drill to populate your history log.
              </div>
            ) : (
              <div className="space-y-3">
                {recentAttempts.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800/80 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          DIFFICULTY_CONFIG[attempt.difficulty]?.bg || 'bg-slate-800'
                        } ${DIFFICULTY_CONFIG[attempt.difficulty]?.color || 'text-slate-300'} border-white/10`}>
                          {attempt.difficulty}
                        </span>
                        <span className="text-xs font-semibold text-white truncate max-w-xs sm:max-w-md">
                          {attempt.topic}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {new Date(attempt.attemptedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 line-clamp-2 mt-1">
                        {attempt.question}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 ${
                        attempt.isCorrect 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {attempt.isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {attempt.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
