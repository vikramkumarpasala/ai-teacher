import React, { useState, useEffect, useRef } from 'react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { 
  Brain, 
  RotateCw, 
  Sparkles, 
  Plus, 
  Trash2, 
  Mic, 
  MicOff, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Flame, 
  ArrowRight, 
  BookOpen, 
  Layers, 
  Volume2,
  Calendar,
  Zap,
  HelpCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Flashcard, UserProfile } from '../types';
import { storageService } from '../services/storageService';
import { aiService, RecallEvaluationData } from '../services/aiService';
import { sound } from '../utils/sound';
import { classifySubject } from '../utils/subjectClassifier';

interface ActiveRecallDeckProps {
  profile: UserProfile | null;
  onAwardXP: (amount: number, minutes?: number) => void;
}

export const ActiveRecallDeck: React.FC<ActiveRecallDeckProps> = ({
  profile,
  onAwardXP,
}) => {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [filter, setFilter] = useState<'all' | 'due' | 'new'>('due');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [showAddCardModal, setShowAddCardModal] = useState(false);
  
  // AI Deck Generator State
  const [genTopic, setGenTopic] = useState('');
  const [genSourceText, setGenSourceText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Active Recall Spoken/Written Evaluator
  const [userSpokenAttempt, setUserSpokenAttempt] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<RecallEvaluationData | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Manual Card State
  const [newCardTopic, setNewCardTopic] = useState('Cognitive Science');
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');
  const [newCardKeyConcept, setNewCardKeyConcept] = useState('');

  // Load cards from storage
  const loadCards = async () => {
    if (!profile?.uid) return;
    const fetched = await storageService.getFlashcards(profile.uid);
    setCards(fetched);
  };

  useEffect(() => {
    loadCards();
  }, [profile?.uid]);

  const todayStr = new Date().toISOString().split('T')[0];

  const dueCards = cards.filter(c => !c.dueDate || c.dueDate <= todayStr);
  const displayedCards = filter === 'due' 
    ? dueCards 
    : filter === 'new' 
    ? cards.filter(c => (c.repetition || 0) === 0) 
    : cards;

  const currentCard = displayedCards[currentIndex] || null;

  // Handle Card Grade (SM-2 Algorithm)
  const handleGrade = async (grade: number) => {
    if (!currentCard || !profile?.uid) return;
    sound.playFlip();

    const { interval, repetition, easeFactor, dueDate } = storageService.calculateNextReview(currentCard, grade);

    const updatedCard: Flashcard = {
      ...currentCard,
      interval,
      repetition,
      easeFactor,
      dueDate,
      lastReviewed: todayStr,
      history: [
        ...(currentCard.history || []),
        { reviewedAt: todayStr, grade }
      ]
    };

    await storageService.saveFlashcard(updatedCard);
    
    // Update local state
    setCards(prev => prev.map(c => c.id === updatedCard.id ? updatedCard : c));
    
    // Award XP based on recall strength
    const xp = grade >= 4 ? 20 : grade >= 3 ? 15 : 10;
    onAwardXP(xp, 1);

    if (grade >= 4) {
      sound.playSuccess();
    }

    // Reset card view
    setIsFlipped(false);
    setUserSpokenAttempt('');
    setEvaluationResult(null);

    // Next card or finish
    if (currentIndex < displayedCards.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      // Completed review deck!
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 }
      });
      setCurrentIndex(0);
    }
  };

  // AI Active Recall Attempt Evaluator
  const handleEvaluateRecall = async () => {
    if (!currentCard || !userSpokenAttempt.trim() || isEvaluating) return;
    setIsEvaluating(true);
    sound.playClick();

    try {
      const result = await aiService.evaluateRecall(
        currentCard.front,
        currentCard.back,
        userSpokenAttempt.trim()
      );
      setEvaluationResult(result);
      setIsFlipped(true); // reveal back for comparison
      sound.playSocraticInsight();
    } catch (err) {
      console.error('Recall evaluation error:', err);
    } finally {
      setIsEvaluating(false);
    }
  };

  // Generate Deck via Gemini
  const handleGenerateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genTopic.trim() || !profile?.uid || isGenerating) return;
    setIsGenerating(true);
    sound.playClick();

    try {
      const generated = await aiService.generateFlashcards(genTopic.trim(), genSourceText.trim(), 6);
      
      const newFlashcards: Flashcard[] = generated.cards.map((c, i) => {
        const detectedSubj = classifySubject({ topic: genTopic.trim(), front: c.front, back: c.back });
        return {
          id: `card_gen_${Date.now()}_${i}`,
          userId: profile.uid,
          topic: genTopic.trim(),
          subject: detectedSubj,
          category: detectedSubj,
          front: c.front,
          back: c.back,
          keyConcept: c.keyConcept,
          hint: c.hint,
          interval: 1,
          repetition: 0,
          easeFactor: 2.5,
          dueDate: todayStr,
          history: [],
        };
      });

      for (const card of newFlashcards) {
        await storageService.saveFlashcard(card);
      }

      setCards(prev => [...newFlashcards, ...prev]);
      setShowGeneratorModal(false);
      setGenTopic('');
      setGenSourceText('');
      setFilter('all');
      setCurrentIndex(0);
      onAwardXP(35, 3);
      sound.playLevelUp();
      confetti({ particleCount: 70, spread: 70 });
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Delete Card
  const handleDeleteCard = async (cardId: string) => {
    if (!profile?.uid) return;
    sound.playClick();
    await storageService.deleteFlashcard(profile.uid, cardId);
    setCards(prev => prev.filter(c => c.id !== cardId));
    if (currentIndex >= displayedCards.length - 1) {
      setCurrentIndex(Math.max(0, displayedCards.length - 2));
    }
  };

  // Voice recording toggle for recall attempt
  const toggleRecording = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Speech recognition is not supported in this browser. Please type your answer.');
      return;
    }

    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    } else {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onstart = () => setIsRecording(true);
      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setUserSpokenAttempt(prev => prev ? `${prev} ${transcript}` : transcript);
        setIsRecording(false);
      };
      rec.onerror = () => setIsRecording(false);
      rec.onend = () => setIsRecording(false);

      recognitionRef.current = rec;
      rec.start();
    }
  };

  // Keyboard shortcut listener (Space to flip, 1-4 for SM-2 rating)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        sound.playFlip();
        setIsFlipped(prev => !prev);
      }
      if (isFlipped) {
        if (e.key === '1') handleGrade(1);
        if (e.key === '2') handleGrade(3);
        if (e.key === '3') handleGrade(4);
        if (e.key === '4') handleGrade(5);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, currentCard]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 relative overflow-hidden backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-inner">
              <Brain className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                <h1 className="text-xl font-bold text-white tracking-tight">Active Recall & Spaced Repetition</h1>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  SuperMemo SM-2
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Strengthen neural retrieval pathways right before forgetting curves decay.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2.5">
            <button
              id="ai-generate-deck-btn"
              onClick={() => {
                sound.playClick();
                setShowGeneratorModal(true);
              }}
              className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Deck Creator</span>
            </button>
            <button
              id="add-manual-card-btn"
              onClick={() => {
                sound.playClick();
                setShowAddCardModal(true);
              }}
              className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Custom Card</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs & Metrics Bar */}
        <div className="mt-5 pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            {[
              { id: 'due', label: 'Due for Review', count: dueCards.length, color: 'text-cyan-400' },
              { id: 'all', label: 'All Cards', count: cards.length, color: 'text-slate-300' },
              { id: 'new', label: 'New / Unlearned', count: cards.filter(c => (c.repetition || 0) === 0).length, color: 'text-blue-400' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  sound.playClick();
                  setFilter(tab.id as any);
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center space-x-1.5 transition-all ${
                  filter === tab.id
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-[0_0_12px_rgba(34,211,238,0.15)] font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.2 rounded-md bg-slate-900/80 text-[10px] font-mono ${tab.color}`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center space-x-4 text-xs text-slate-400 font-mono">
            <span className="flex items-center space-x-1.5">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>Next Interval: <strong className="text-white">{currentCard?.interval || 1}d</strong></span>
            </span>
            <span className="flex items-center space-x-1.5">
              <Zap className="w-3.5 h-3.5 text-blue-400" />
              <span>Ease Factor: <strong className="text-white">{currentCard?.easeFactor || 2.5}x</strong></span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Flashcard Arena */}
      {displayedCards.length === 0 ? (
        <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-12 text-center backdrop-blur-xl shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto mb-4 shadow-[0_0_12px_rgba(34,211,238,0.3)]">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-white mb-1">Zero Cards Due Right Now!</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-6">
            You are completely caught up with your spaced repetition schedule. Your memory consolidation is on track!
          </p>
          <div className="flex justify-center space-x-3">
            <button
              onClick={() => {
                setFilter('all');
                setCurrentIndex(0);
              }}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white border border-white/10 transition-colors"
            >
              Review All {cards.length} Cards Anyway
            </button>
            <button
              onClick={() => setShowGeneratorModal(true)}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all"
            >
              Generate New AI Deck
            </button>
          </div>
        </div>
      ) : currentCard ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Card Center View (8 Cols) */}
          <div className="lg:col-span-8 space-y-4">
            {/* Card Card Container with 3D Flip Style */}
            <div
              id="active-recall-card-wrapper"
              onClick={() => {
                sound.playFlip();
                setIsFlipped(!isFlipped);
              }}
              className={`cursor-pointer relative min-h-[380px] rounded-3xl p-8 flex flex-col justify-between border shadow-2xl transition-all duration-500 select-none backdrop-blur-xl ${
                isFlipped
                  ? 'bg-gradient-to-br from-slate-900/90 via-slate-900/95 to-blue-950/80 border-cyan-500/40 shadow-[0_0_20px_rgba(34,211,238,0.15)]'
                  : 'bg-white/[0.03] border-white/10 hover:border-cyan-500/30'
              }`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/5">
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-lg bg-white/5 text-slate-300 border border-white/10">
                    {currentCard.topic}
                  </span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 font-mono border border-cyan-500/30">
                    {currentCard.keyConcept}
                  </span>
                </div>

                <div className="flex items-center space-x-3 text-xs text-slate-400">
                  <span className="font-mono">
                    Card {currentIndex + 1} of {displayedCards.length}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCard(currentCard.id);
                    }}
                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                    title="Delete card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Body (Front or Back) */}
              <div className="my-auto py-6 text-center">
                {!isFlipped ? (
                  <div className="space-y-4">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                      Active Retrieval Prompt
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-white leading-relaxed max-w-xl mx-auto">
                      {currentCard.front}
                    </h2>
                    {currentCard.hint && (
                      <p className="text-xs text-slate-400 italic">
                        💡 Hint: {currentCard.hint}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 pt-3">
                      Try recalling the key concept in your mind or speaking it before flipping. (Press Space to flip)
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 text-left animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                        Target Concept & Explanation
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        SM-2 Interval: {currentCard.interval}d (Rep: {currentCard.repetition})
                      </span>
                    </div>

                    <div className="text-sm sm:text-base text-slate-100 leading-relaxed font-sans bg-slate-950/60 p-5 rounded-2xl border border-white/10">
                      <MarkdownRenderer content={currentCard.back} />
                    </div>

                    {/* AI Evaluation feedback if run */}
                    {evaluationResult && (
                      <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-slate-200 space-y-1.5 animate-fadeIn">
                        <div className="flex items-center justify-between font-bold text-cyan-300">
                          <span>AI Recall Score: {evaluationResult.accuracyPercentage}%</span>
                          <span>Suggested Grade: {evaluationResult.grade}/5</span>
                        </div>
                        <p className="text-slate-300">{evaluationResult.feedback}</p>
                        {evaluationResult.memoryHook && (
                          <div className="text-[11px] text-cyan-200 italic pt-1">
                            🧠 Memory Hook: {evaluationResult.memoryHook}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center space-x-1.5 text-cyan-400">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Click anywhere to flip</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  Due: {currentCard.dueDate || 'Today'}
                </span>
              </div>
            </div>

            {/* SuperMemo Confidence Grading Buttons (Visible when flipped) */}
            {isFlipped ? (
              <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-5 shadow-xl backdrop-blur-xl animate-fadeIn">
                <div className="text-xs font-semibold text-slate-300 mb-3 flex items-center justify-between">
                  <span>How easily did you recall this? (Keys 1-4)</span>
                  <span className="text-[11px] font-mono text-cyan-400">SuperMemo SM-2 Algorithm</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    id="grade-again-btn"
                    onClick={() => handleGrade(1)}
                    className="p-3.5 rounded-2xl bg-rose-950/30 hover:bg-rose-900/50 border border-rose-500/30 text-rose-200 text-xs font-bold transition-all text-center group cursor-pointer"
                  >
                    <div className="text-sm font-extrabold">Again</div>
                    <div className="text-[10px] text-rose-400 font-mono mt-0.5">&lt; 1 Day (+10 XP)</div>
                    <div className="text-[9px] text-slate-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Press 1</div>
                  </button>

                  <button
                    id="grade-hard-btn"
                    onClick={() => handleGrade(3)}
                    className="p-3.5 rounded-2xl bg-amber-950/30 hover:bg-amber-900/50 border border-amber-500/30 text-amber-200 text-xs font-bold transition-all text-center group cursor-pointer"
                  >
                    <div className="text-sm font-extrabold">Hard</div>
                    <div className="text-[10px] text-amber-400 font-mono mt-0.5">2-3 Days (+15 XP)</div>
                    <div className="text-[9px] text-slate-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Press 2</div>
                  </button>

                  <button
                    id="grade-good-btn"
                    onClick={() => handleGrade(4)}
                    className="p-3.5 rounded-2xl bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/30 text-cyan-200 text-xs font-bold transition-all text-center group cursor-pointer"
                  >
                    <div className="text-sm font-extrabold">Good</div>
                    <div className="text-[10px] text-cyan-400 font-mono mt-0.5">5-7 Days (+20 XP)</div>
                    <div className="text-[9px] text-slate-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Press 3</div>
                  </button>

                  <button
                    id="grade-easy-btn"
                    onClick={() => handleGrade(5)}
                    className="p-3.5 rounded-2xl bg-blue-950/30 hover:bg-blue-900/50 border border-blue-500/30 text-blue-200 text-xs font-bold transition-all text-center group cursor-pointer"
                  >
                    <div className="text-sm font-extrabold">Easy</div>
                    <div className="text-[10px] text-blue-400 font-mono mt-0.5">10-14+ Days (+25 XP)</div>
                    <div className="text-[9px] text-slate-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Press 4</div>
                  </button>
                </div>
              </div>
            ) : (
              /* Spoken/Written Recall Pre-Test Section */
              <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-5 shadow-xl backdrop-blur-xl">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-cyan-400 flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Spoken/Written Recall Tester</span>
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Grade before flipping
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`p-2.5 rounded-xl border transition-all ${
                      isRecording
                        ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                        : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                    }`}
                    title={isRecording ? 'Listening... click to stop' : 'Speak your recollection'}
                  >
                    {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-cyan-400" />}
                  </button>

                  <input
                    type="text"
                    id="recall-attempt-input"
                    value={userSpokenAttempt}
                    onChange={(e) => setUserSpokenAttempt(e.target.value)}
                    placeholder="Speak or type your answer from memory..."
                    className="flex-1 bg-slate-900/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                  />

                  <button
                    onClick={handleEvaluateRecall}
                    disabled={!userSpokenAttempt.trim() || isEvaluating}
                    className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center space-x-1 transition-all shadow-md shadow-cyan-500/20 cursor-pointer"
                  >
                    {isEvaluating ? (
                      <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Grade Recall</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 Cols: Deck Stats & Spaced Repetition Science */}
          <div className="lg:col-span-4 space-y-6">
            {/* Deck Progress Card */}
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl">
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider block mb-3">
                Session Progress
              </span>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs text-slate-300 mb-1 font-mono">
                    <span>Card Progress</span>
                    <span>{currentIndex + 1} / {displayedCards.length}</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-cyan-400 h-full rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
                      style={{ width: `${Math.round(((currentIndex + 1) / displayedCards.length) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 text-center text-xs">
                  <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">Total Vault Cards</div>
                    <div className="text-base font-bold text-white font-mono">{cards.length}</div>
                  </div>
                  <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">Due Today</div>
                    <div className="text-base font-bold text-cyan-400 font-mono">{dueCards.length}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Spaced Repetition SM-2 Explanation */}
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl text-xs text-slate-300 space-y-2.5">
              <div className="font-bold text-cyan-400 flex items-center space-x-2">
                <Brain className="w-4 h-4 text-cyan-400" />
                <span>The SuperMemo SM-2 Protocol</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Cards you find <strong className="text-cyan-300">Easy</strong> get pushed 2-3x further into the future. Cards marked <strong className="text-rose-300">Again</strong> reset to 1 day so you never allow weak links to break.
              </p>
              <div className="p-3 rounded-2xl bg-slate-950/60 border border-white/10 font-mono text-[10px] text-cyan-300">
                I(1) = 1 day • I(2) = 6 days • I(n) = I(n-1) × EF
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* AI Deck Creator Modal */}
      {showGeneratorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-[#0b1120] border border-white/15 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">AI Active Recall Generator</h3>
              </div>
              <button
                onClick={() => setShowGeneratorModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGenerateDeck} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Topic or Subject
                </label>
                <input
                  type="text"
                  id="gen-topic-input"
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  placeholder="e.g. Distributed Consensus (Raft & Paxos), Mitochondria Bioenergetics"
                  required
                  className="w-full bg-slate-900/70 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Optional: Paste Lecture Notes or Article Excerpt
                </label>
                <textarea
                  id="gen-source-text-input"
                  rows={4}
                  value={genSourceText}
                  onChange={(e) => setGenSourceText(e.target.value)}
                  placeholder="Paste any source text here and Gemini will extract high-yield active recall flashcards..."
                  className="w-full bg-slate-900/70 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div className="flex items-center justify-end space-x-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGeneratorModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-medium border border-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!genTopic.trim() || isGenerating}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center space-x-1.5 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>Synthesizing Flashcards...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate 6 High-Yield Cards</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Card Creator Modal */}
      {showAddCardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-[#0b1120] border border-white/15 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-white">Create Custom Flashcard</h3>
              <button
                onClick={() => setShowAddCardModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!profile?.uid || !newCardFront.trim() || !newCardBack.trim()) return;
                const detectedSubj = classifySubject({ topic: newCardTopic.trim(), front: newCardFront.trim(), back: newCardBack.trim() });
                const card: Flashcard = {
                  id: `card_custom_${Date.now()}`,
                  userId: profile.uid,
                  topic: newCardTopic.trim() || 'General',
                  subject: detectedSubj,
                  category: detectedSubj,
                  front: newCardFront.trim(),
                  back: newCardBack.trim(),
                  keyConcept: newCardKeyConcept.trim() || newCardTopic.trim(),
                  interval: 1,
                  repetition: 0,
                  easeFactor: 2.5,
                  dueDate: todayStr,
                  history: [],
                };
                await storageService.saveFlashcard(card);
                setCards(prev => [card, ...prev]);
                setShowAddCardModal(false);
                setNewCardFront('');
                setNewCardBack('');
                setNewCardKeyConcept('');
                sound.playSuccess();
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Topic / Subject</label>
                <input
                  type="text"
                  value={newCardTopic}
                  onChange={(e) => setNewCardTopic(e.target.value)}
                  className="w-full bg-slate-900/70 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-500/50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Question / Active Retrieval Prompt (Front)</label>
                <textarea
                  rows={3}
                  value={newCardFront}
                  onChange={(e) => setNewCardFront(e.target.value)}
                  placeholder="e.g. What is the difference between synchronous and asynchronous consensus?"
                  className="w-full bg-slate-900/70 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-500/50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Answer / Explanation (Back)</label>
                <textarea
                  rows={3}
                  value={newCardBack}
                  onChange={(e) => setNewCardBack(e.target.value)}
                  placeholder="Key explanation with core concept highlighted..."
                  className="w-full bg-slate-900/70 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-500/50"
                  required
                />
              </div>

              <div className="flex justify-end space-x-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCardModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-medium border border-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer"
                >
                  Save Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
