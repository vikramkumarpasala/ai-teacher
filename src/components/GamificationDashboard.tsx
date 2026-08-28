import React, { useState } from 'react';
import { 
  Flame, 
  Trophy, 
  Award, 
  Zap, 
  ShieldAlert, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  Sparkles, 
  Calendar, 
  Target, 
  TrendingUp,
  ShoppingBag
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { UserProfile, Badge } from '../types';
import { sound } from '../utils/sound';

interface GamificationDashboardProps {
  profile: UserProfile | null;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onAwardXP: (amount: number, minutes?: number) => void;
}

export const GamificationDashboard: React.FC<GamificationDashboardProps> = ({
  profile,
  onUpdateProfile,
  onAwardXP,
}) => {
  const [dailyGoal, setDailyGoal] = useState<number>(profile?.dailyGoalMinutes || 15);
  const [boughtFreeze, setBoughtFreeze] = useState(false);

  // Sync state if profile changes
  React.useEffect(() => {
    if (profile?.dailyGoalMinutes) {
      setDailyGoal(profile.dailyGoalMinutes);
    }
  }, [profile?.dailyGoalMinutes]);

  const xp = typeof profile?.xp === 'number' ? profile.xp : 150;
  const level = typeof profile?.level === 'number' ? profile.level : 1;
  const streak = typeof profile?.streakDays === 'number' ? profile.streakDays : 1;
  const freezeCount = typeof profile?.streakFreezeCount === 'number' ? profile.streakFreezeCount : 0;
  const minutesStudied = typeof profile?.todayMinutesStudied === 'number' ? profile.todayMinutesStudied : 0;

  const currentLevelMinXP = (level - 1) * 200;
  const nextLevelXP = level * 200;
  const xpInCurrentLevel = Math.max(0, xp - currentLevelMinXP);
  const xpProgressPercent = Math.min(100, Math.round((xpInCurrentLevel / 200) * 100));

  const dailyGoalPercent = Math.min(100, Math.round((minutesStudied / (dailyGoal || 15)) * 100));

  // Buy streak freeze with XP
  const handleBuyFreeze = () => {
    if (xp < 100) {
      alert('You need at least 100 XP to acquire a Streak Freeze shield!');
      return;
    }
    sound.playSuccess();
    confetti({ particleCount: 40, spread: 50 });
    onUpdateProfile({
      xp: xp - 100,
      streakFreezeCount: freezeCount + 1,
    });
    setBoughtFreeze(true);
    setTimeout(() => setBoughtFreeze(false), 3000);
  };

  const handleUpdateGoal = (newGoal: number) => {
    setDailyGoal(newGoal);
    onUpdateProfile({ dailyGoalMinutes: newGoal });
    sound.playClick();
  };

  // Mock 7-day streak heatmap (last 7 days)
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Hero Streak & XP Banner */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 sm:p-8 relative overflow-hidden backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center space-x-5">
            {/* Animated Big Flame */}
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-500/40 p-0.5 shadow-[0_0_20px_rgba(34,211,238,0.2)]">
              <div className="w-full h-full bg-slate-950/80 rounded-2xl flex items-center justify-center backdrop-blur-sm">
                <Flame className="w-10 h-10 text-cyan-400 fill-cyan-400 animate-bounce" />
              </div>
            </div>

            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {streak}-Day Learning Streak!
                </h1>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Neuroplastic retention multiplies exponentially with continuous daily active recall sessions.
              </p>
            </div>
          </div>

          {/* Freeze Protection Status */}
          <div className="flex items-center space-x-3.5 bg-slate-950/60 border border-white/10 p-4 rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              {freezeCount > 0 ? <ShieldCheck className="w-6 h-6 text-cyan-400" /> : <ShieldAlert className="w-6 h-6 text-amber-400" />}
            </div>
            <div>
              <div className="text-xs font-bold text-white">
                {freezeCount} Streak Freeze {freezeCount === 1 ? 'Shield' : 'Shields'}
              </div>
              <div className="text-[11px] text-slate-400">
                {freezeCount > 0 ? 'Your streak is insured against missed days.' : 'No shield active.'}
              </div>
            </div>
          </div>
        </div>

        {/* Level Progression Bar */}
        <div className="mt-8 pt-6 border-t border-white/5">
          <div className="flex items-center justify-between text-xs mb-2.5">
            <span className="font-bold text-slate-200 flex items-center space-x-2">
              <Trophy className="w-4 h-4 text-cyan-400" />
              <span>Level {level} Scholar</span>
            </span>
            <span className="font-mono text-slate-400">
              {xpInCurrentLevel} / 200 XP to Level {level + 1} ({xp} Total XP)
            </span>
          </div>

          <div className="w-full bg-slate-950/60 border border-white/5 rounded-full h-3 overflow-hidden p-0.5">
            <div
              className="bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 h-full rounded-full transition-all duration-700 shadow-[0_0_12px_rgba(34,211,238,0.5)]"
              style={{ width: `${xpProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Grid: Daily Goal & Streak Freeze Shop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Daily Study Goal */}
        <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Target className="w-4 h-4 text-cyan-400" />
              <span>Daily Inquiry Goal</span>
            </span>
            <span className="text-xs font-mono font-bold text-cyan-300">
              {minutesStudied} / {dailyGoal} mins
            </span>
          </div>

          {/* Goal Bar */}
          <div>
            <div className="w-full bg-slate-950/60 border border-white/5 rounded-full h-3 overflow-hidden">
              <div
                className="bg-gradient-to-r from-cyan-500 to-emerald-500 h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(34,211,238,0.4)]"
                style={{ width: `${dailyGoalPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-2">
              <span>{dailyGoalPercent}% Completed Today</span>
              {dailyGoalPercent >= 100 ? (
                <span className="text-cyan-400 font-bold flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Goal Achieved!</span>
                </span>
              ) : (
                <span>{Math.max(0, dailyGoal - minutesStudied)}m remaining</span>
              )}
            </div>
          </div>

          {/* Adjust Target Slider */}
          <div className="pt-4 border-t border-white/5">
            <label className="block text-xs text-slate-300 mb-2">
              Adjust Daily Study Target: <strong className="text-cyan-400">{dailyGoal} mins/day</strong>
            </label>
            <input
              type="range"
              min="5"
              max="60"
              step="5"
              value={dailyGoal}
              onChange={(e) => handleUpdateGoal(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
              <span>5m (Bite-sized)</span>
              <span>15m (Optimal)</span>
              <span>60m (Intensive)</span>
            </div>
          </div>
        </div>

        {/* Streak Freeze Shop */}
        <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center space-x-1.5">
              <ShoppingBag className="w-4 h-4 text-cyan-400" />
              <span>Streak Powerup Shop</span>
            </span>
            <span className="text-xs font-mono font-bold text-cyan-300">
              {xp} XP Available
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/10 flex items-center justify-between">
            <div className="flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Streak Freeze Token</h4>
                <p className="text-[11px] text-slate-400">Protects your flame for 1 inactive day</p>
              </div>
            </div>

            <button
              onClick={handleBuyFreeze}
              disabled={xp < 100}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all flex items-center space-x-1 cursor-pointer"
            >
              <span>Buy (100 XP)</span>
            </button>
          </div>

          {boughtFreeze && (
            <div className="p-3 bg-cyan-950/40 border border-cyan-500/40 rounded-2xl text-xs text-cyan-300 flex items-center space-x-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-cyan-400" />
              <span>Streak Freeze equipped successfully!</span>
            </div>
          )}
        </div>
      </div>

      {/* Unlockable Badges Showcase */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/5">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Award className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-white">Mastery Achievements & Badges</h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {profile?.badges?.filter(b => b.unlockedAt).length || 1} / {profile?.badges?.length || 6} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {(profile?.badges || []).map((badge) => {
            const isUnlocked = !!badge.unlockedAt;
            return (
              <div
                key={badge.id}
                className={`p-4 rounded-2xl border transition-all ${
                  isUnlocked
                    ? 'bg-white/5 border-cyan-500/30 shadow-[0_0_15px_rgba(34,211,238,0.08)]'
                    : 'bg-slate-950/40 border-white/5 opacity-40'
                }`}
              >
                <div className="flex items-start space-x-3.5">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 ${
                    isUnlocked ? 'bg-cyan-500/20 border border-cyan-500/40 shadow-inner' : 'bg-white/5'
                  }`}>
                    {badge.icon}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center space-x-1.5">
                      <span>{badge.title}</span>
                      {isUnlocked && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      {badge.description}
                    </p>
                    <div className="mt-2 text-[10px] font-mono text-slate-500">
                      {isUnlocked ? `Unlocked on ${badge.unlockedAt}` : 'In Progress'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
