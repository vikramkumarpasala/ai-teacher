import React, { useState } from 'react';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { LoginPage } from './components/LoginPage';
import { SocraticTutor } from './components/SocraticTutor';
import { ActiveRecallDeck } from './components/ActiveRecallDeck';
import { AdaptiveQuizArena } from './components/AdaptiveQuizArena';
import { ExamSimulatorArena } from './components/ExamSimulatorArena';
import { PracticeGenerator } from './components/PracticeGenerator';
import { LearningPathStudio } from './components/LearningPathStudio';
import { StudyPlanner } from './components/StudyPlanner';
import { GamificationDashboard } from './components/GamificationDashboard';
import { AuthModal } from './components/AuthModal';
import { useAuth } from './hooks/useAuth';
import { LearningMode, Flashcard, PracticeDifficulty } from './types';
import { sound } from './utils/sound';

export default function App() {
  const [currentMode, setCurrentMode] = useState<LearningMode>('dashboard');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [activeSocraticTopic, setActiveSocraticTopic] = useState<string | null>(null);
  const [activePracticeTopic, setActivePracticeTopic] = useState<string | undefined>(undefined);
  const [activePracticeDifficulty, setActivePracticeDifficulty] = useState<PracticeDifficulty | undefined>(undefined);

  const { 
    profile, 
    loginWithGoogle, 
    loginWithEmail, 
    signupWithEmail, 
    logout, 
    updateProfile, 
    awardXP, 
    authError,
    setAuthError 
  } = useAuth();

  // Cross-module action handlers
  const handleLaunchSocraticWithSeed = (seedPrompt: string, topic: string) => {
    setActiveSocraticTopic(topic);
    setCurrentMode('socratic');
    sound.playClick();
  };

  const handleLaunchSocraticTopic = (topic: string) => {
    setActiveSocraticTopic(topic);
    setCurrentMode('socratic');
    sound.playClick();
  };

  const handleLaunchPractice = (topic: string, subtopic?: string, difficulty?: any) => {
    setActivePracticeTopic(topic);
    if (difficulty) {
      setActivePracticeDifficulty(difficulty as PracticeDifficulty);
    }
    setCurrentMode('practice');
    sound.playClick();
  };

  const handleGenerateCardsForModule = (topic: string, objective: string) => {
    setCurrentMode('recall');
    sound.playClick();
  };

  const handleCardAddedFromSocratic = (card: Flashcard) => {
    // Handled in SocraticTutor
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-200 flex flex-col selection:bg-cyan-500 selection:text-slate-950 font-sans antialiased relative overflow-x-hidden">
      {/* Subtle Background Radial Aura */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-0 right-1/4 w-96 h-96 bg-blue-600/5 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Top Navigation */}
      <Navbar
        currentMode={currentMode}
        onSelectMode={(mode) => {
          setCurrentMode(mode);
        }}
        profile={profile}
        onOpenAuth={() => setCurrentMode('login')}
      />

      {/* Main Learning Canvas */}
      <main className="flex-1 pb-12">
        {currentMode === 'dashboard' && (
          <Dashboard
            profile={profile}
            onNavigate={(mode) => setCurrentMode(mode)}
            onLaunchSocraticTopic={handleLaunchSocraticTopic}
            onLaunchPractice={handleLaunchPractice}
            onAwardXP={awardXP}
            onUpdateProfile={updateProfile}
          />
        )}

        {currentMode === 'planner' && (
          <StudyPlanner
            profile={profile}
            onAwardXP={awardXP}
            onLaunchSocratic={handleLaunchSocraticWithSeed}
            onNavigate={(mode) => setCurrentMode(mode)}
          />
        )}

        {currentMode === 'login' && (
          <LoginPage
            profile={profile}
            onLoginGoogle={loginWithGoogle}
            onLoginEmail={loginWithEmail}
            onSignupEmail={signupWithEmail}
            onLogout={logout}
            onUpdateProfile={updateProfile}
            onNavigateToDashboard={() => setCurrentMode('dashboard')}
            authError={authError}
            onClearError={() => setAuthError(null)}
          />
        )}

        {currentMode === 'socratic' && (
          <SocraticTutor
            profile={profile}
            onAwardXP={awardXP}
            onCardAdded={handleCardAddedFromSocratic}
            initialTopic={activeSocraticTopic || undefined}
          />
        )}

        {currentMode === 'recall' && (
          <ActiveRecallDeck
            profile={profile}
            onAwardXP={awardXP}
          />
        )}

        {currentMode === 'quiz' && (
          <AdaptiveQuizArena
            profile={profile}
            onAwardXP={awardXP}
            onLaunchSocratic={handleLaunchSocraticWithSeed}
            onNavigate={(mode) => setCurrentMode(mode)}
          />
        )}

        {currentMode === 'exam' && (
          <ExamSimulatorArena
            profile={profile}
            onAwardXP={awardXP}
            onLaunchSocratic={handleLaunchSocraticWithSeed}
            onNavigate={(mode) => setCurrentMode(mode)}
          />
        )}

        {currentMode === 'practice' && (
          <PracticeGenerator
            profile={profile}
            onAwardXP={awardXP}
            onLaunchSocratic={(topic, seed) => handleLaunchSocraticWithSeed(seed || '', topic)}
            onNavigate={(mode) => setCurrentMode(mode as LearningMode)}
            initialTopic={activePracticeTopic}
            initialDifficulty={activePracticeDifficulty}
          />
        )}

        {currentMode === 'paths' && (
          <LearningPathStudio
            profile={profile}
            onAwardXP={awardXP}
            onLaunchSocratic={handleLaunchSocraticWithSeed}
            onGenerateCardsForModule={handleGenerateCardsForModule}
          />
        )}

        {currentMode === 'profile' && (
          <GamificationDashboard
            profile={profile}
            onUpdateProfile={updateProfile}
            onAwardXP={awardXP}
          />
        )}
      </main>

      {/* Platform Footer */}
      <footer className="border-t border-white/5 py-4 px-6 bg-slate-950/60 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center space-x-3">
            <span className="text-slate-400 text-[11px]">
              EduFlow AI • SuperMemo SM-2 Spaced Repetition & AI Cognitive Tutor Engine • Firebase Cloud Synced
            </span>
          </div>

          <div className="flex items-center space-x-4 text-[11px] font-mono text-slate-500">
            <span>FIRESTORE LIVE</span>
            <span>V2.5.0</span>
          </div>
        </div>
      </footer>

      {/* Authentication & Profile Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        profile={profile}
        onLoginGoogle={loginWithGoogle}
        onLogout={logout}
        authError={authError}
      />
    </div>
  );
}

