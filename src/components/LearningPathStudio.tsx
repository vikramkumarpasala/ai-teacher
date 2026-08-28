import React, { useState, useEffect } from 'react';
import { 
  Compass, 
  Sparkles, 
  CheckCircle2, 
  Circle, 
  Clock, 
  ArrowRight, 
  BookOpen, 
  Brain, 
  Layers, 
  Award, 
  Plus, 
  Trash2,
  Share2,
  Lightbulb
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { LearningPath, CourseModule, UserProfile } from '../types';
import { aiService } from '../services/aiService';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';
import { classifySubject, SUBJECT_METADATA } from '../utils/subjectClassifier';

interface LearningPathStudioProps {
  profile: UserProfile | null;
  onAwardXP: (amount: number, minutes?: number) => void;
  onLaunchSocratic: (seedPrompt: string, topic: string) => void;
  onGenerateCardsForModule: (topic: string, objective: string) => void;
}

export const LearningPathStudio: React.FC<LearningPathStudioProps> = ({
  profile,
  onAwardXP,
  onLaunchSocratic,
  onGenerateCardsForModule,
}) => {
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [activePathId, setActivePathId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Path Creation Form
  const [topicInput, setTopicInput] = useState('');
  const [levelInput, setLevelInput] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [goalInput, setGoalInput] = useState('Deep conceptual understanding & practical mastery');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Load saved paths
  const loadPaths = async () => {
    if (!profile?.uid) return;
    const fetched = await storageService.getLearningPaths(profile.uid);
    setPaths(fetched);
    if (fetched.length > 0 && !activePathId) {
      setActivePathId(fetched[0].id);
    }
  };

  useEffect(() => {
    loadPaths();
  }, [profile?.uid]);

  // Generate new roadmap via Gemini
  const handleGeneratePath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicInput.trim() || !profile?.uid || isGenerating) return;
    setIsGenerating(true);
    sound.playClick();

    try {
      const generated = await aiService.generateLearningPath(topicInput.trim(), levelInput, goalInput.trim());
      generated.userId = profile.uid;
      const detectedSubject = classifySubject({ topic: topicInput.trim(), title: generated.topic, tags: generated.tags });
      generated.subject = detectedSubject;
      generated.category = detectedSubject;

      await storageService.saveLearningPath(generated);
      setPaths(prev => [generated, ...prev]);
      setActivePathId(generated.id);
      setShowCreateModal(false);
      setTopicInput('');
      onAwardXP(40, 5);
      sound.playLevelUp();
      confetti({ particleCount: 60, spread: 60 });
    } catch (err) {
      console.error('Curriculum generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Toggle module completion
  const handleToggleModule = async (pathId: string, moduleId: string) => {
    const targetPath = paths.find(p => p.id === pathId);
    if (!targetPath || !profile?.uid) return;

    sound.playClick();
    const updatedModules = targetPath.modules.map(m => {
      if (m.id === moduleId) {
        const completed = !m.completed;
        if (completed) {
          sound.playSuccess();
          onAwardXP(25, 2);
        }
        return { ...m, completed };
      }
      return m;
    });

    const completedCount = updatedModules.filter(m => m.completed).length;
    const progressPercentage = Math.round((completedCount / updatedModules.length) * 100);

    const updatedPath: LearningPath = {
      ...targetPath,
      modules: updatedModules,
      progressPercentage,
    };

    await storageService.saveLearningPath(updatedPath);
    setPaths(prev => prev.map(p => p.id === pathId ? updatedPath : p));

    if (progressPercentage === 100) {
      sound.playLevelUp();
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 }
      });
    }
  };

  const activePath = paths.find(p => p.id === activePathId) || paths[0] || null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 relative overflow-hidden backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-inner">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                <h1 className="text-xl font-bold text-white tracking-tight">Curriculum & Roadmap Studio</h1>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  AI Tailored
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Turn any topic into an interconnected multi-week mastery syllabus with Socratic seeds.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              setShowCreateModal(true);
            }}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate New Curriculum</span>
          </button>
        </div>

        {/* Existing Roadmap Tabs */}
        {paths.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/5 flex items-center space-x-2 overflow-x-auto pb-1">
            <span className="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider whitespace-nowrap mr-1">
              Your Roadmaps:
            </span>
            {paths.map(p => {
              const isComp = p.progressPercentage === 100 || (Boolean(p.modules?.length) && p.modules.every(m => m.completed));
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    sound.playClick();
                    setActivePathId(p.id);
                  }}
                  className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    activePath?.id === p.id
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-[0_0_12px_rgba(34,211,238,0.15)] font-bold'
                      : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5'
                  }`}
                >
                  <span>{p.topic}</span>
                  {isComp ? (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                      100%
                    </span>
                  ) : (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900/80 text-slate-400 border border-white/10">
                      Active
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Roadmap Display */}
      {paths.length === 0 ? (
        <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-12 text-center shadow-2xl backdrop-blur-xl">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto mb-4 shadow-[0_0_15px_rgba(34,211,238,0.2)]">
            <Compass className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-white mb-1">Create Your First AI Learning Journey</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-6">
            Enter any discipline, theory, or technological domain to generate an interactive step-by-step curriculum with learning objectives and Socratic launchpads.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            Design Custom Syllabus
          </button>
        </div>
      ) : activePath ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Syllabus Modules List */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-7 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    {activePath.level} Level
                  </span>
                  <h2 className="text-xl font-bold text-white mt-1.5">{activePath.topic}</h2>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-400">Status</div>
                  {activePath.progressPercentage === 100 || (Boolean(activePath.modules?.length) && activePath.modules.every(m => m.completed)) ? (
                    <div className="text-sm font-bold font-mono text-emerald-400 flex items-center space-x-1 justify-end">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>100% Completed</span>
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-slate-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg">
                      In Progress
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-300 my-5 leading-relaxed bg-slate-950/60 p-4 rounded-2xl border border-white/10">
                {activePath.overview}
              </p>

              {/* Module Cards */}
              <div className="space-y-4 mt-6">
                {activePath.modules.map((mod, idx) => (
                  <div
                    key={mod.id}
                    className={`rounded-2xl border p-5 transition-all ${
                      mod.completed
                        ? 'bg-cyan-950/20 border-cyan-500/30'
                        : 'bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start space-x-3.5">
                        <button
                          onClick={() => handleToggleModule(activePath.id, mod.id)}
                          className="mt-0.5 text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
                        >
                          {mod.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-cyan-400 fill-cyan-400/20" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-500" />
                          )}
                        </button>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className={`text-sm font-bold ${mod.completed ? 'text-cyan-200 line-through' : 'text-white'}`}>
                              {mod.title}
                            </h3>
                            <span className="text-[10px] text-slate-400 font-mono flex items-center space-x-1">
                              <Clock className="w-3 h-3 text-cyan-400" />
                              <span>{mod.estimatedMinutes}m</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                            {mod.summary}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Objectives */}
                    <div className="mt-3.5 pl-8">
                      <div className="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider mb-1.5">Learning Objectives:</div>
                      <ul className="space-y-1">
                        {mod.learningObjectives.map((obj, i) => (
                          <li key={i} className="text-xs text-slate-300 flex items-center space-x-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Action Launchers */}
                    <div className="mt-4 pt-3.5 border-t border-white/5 pl-8 flex flex-wrap items-center gap-2.5">
                      <button
                        onClick={() => {
                          sound.playClick();
                          onLaunchSocratic(mod.socraticSeedPrompt, activePath.topic);
                        }}
                        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Launch AI Tutor Session</span>
                      </button>

                      <button
                        onClick={() => {
                          sound.playClick();
                          onGenerateCardsForModule(activePath.topic, mod.learningObjectives.join(', '));
                        }}
                        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Brain className="w-3.5 h-3.5 text-blue-400" />
                        <span>Generate Active Recall Deck</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Progress & Subject Domains */}
          <div className="lg:col-span-4 space-y-6">
            {/* Progress Gauge */}
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl">
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider block mb-2.5">
                Roadmap Mastery
              </span>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <span>Modules Mastered</span>
                <span className="font-mono text-cyan-400 font-bold">
                  {activePath.modules.filter(m => m.completed).length} / {activePath.modules.length}
                </span>
              </div>
              {activePath.progressPercentage === 100 || (Boolean(activePath.modules?.length) && activePath.modules.every(m => m.completed)) ? (
                <>
                  <div className="w-full bg-slate-950/60 border border-emerald-500/20 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                      style={{ width: `100%` }}
                    />
                  </div>
                  <div className="mt-4 p-3.5 bg-emerald-950/30 border border-emerald-500/40 rounded-2xl text-xs text-emerald-200 flex items-center space-x-2">
                    <Award className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>Congratulations! You have achieved 100% curriculum mastery for this roadmap!</span>
                  </div>
                </>
              ) : (
                <div className="mt-3 p-3 bg-slate-950/50 border border-white/5 rounded-xl text-xs text-slate-400">
                  Complete all modules to unlock 100% curriculum mastery and roadmap certification.
                </div>
              )}
            </div>

            {/* Tags */}
            <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl text-xs">
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-3">
                Subject Domains
              </span>
              <div className="flex flex-wrap gap-2">
                {activePath.tags.map((tag, i) => (
                  <span key={i} className="px-3 py-1 rounded-xl bg-white/5 border border-white/5 text-slate-300 font-mono text-[11px]">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Create Roadmap Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-slate-950 border border-white/15 rounded-3xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Generate AI Curriculum</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGeneratePath} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Topic or Discipline
                </label>
                <input
                  type="text"
                  id="syllabus-topic-input"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="e.g. Quantum Computing, Behavioral Economics, Rust Systems Programming"
                  required
                  className="w-full bg-slate-900/80 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Current Proficiency Level
                </label>
                <select
                  value={levelInput}
                  onChange={(e) => setLevelInput(e.target.value as any)}
                  className="w-full bg-slate-900/80 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                >
                  <option value="Beginner">Beginner (Intuitions, Core Analogies, Fundamentals)</option>
                  <option value="Intermediate">Intermediate (Mechanics, Formalisms, Systems)</option>
                  <option value="Advanced">Advanced (First Principles, Edge Cases, Synthesis)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Primary Learning Goal
                </label>
                <input
                  type="text"
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  placeholder="e.g. Build production apps, pass technical interview, research paper readiness"
                  className="w-full bg-slate-900/80 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex justify-end space-x-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!topicInput.trim() || isGenerating}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center space-x-1.5 shadow-lg shadow-cyan-500/20 cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>Architecting Roadmap...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Build Curriculum</span>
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
