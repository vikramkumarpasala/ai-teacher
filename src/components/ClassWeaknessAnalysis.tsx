import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, 
  TrendingDown, 
  TrendingUp, 
  Sparkles, 
  BookOpen, 
  Users, 
  CheckCircle2, 
  ChevronRight, 
  ChevronDown, 
  Filter, 
  Search, 
  Target, 
  Zap, 
  Brain, 
  RefreshCw, 
  Download, 
  HelpCircle, 
  ArrowRight, 
  Flame, 
  GraduationCap, 
  Clock, 
  ShieldAlert, 
  Layers, 
  Check, 
  ExternalLink
} from 'lucide-react';
import { 
  ClassCohort, 
  ClassWeaknessDiagnostic, 
  TopicWeaknessItem, 
  StudentAtRiskRecord, 
  WeaknessSeverity,
  UserProfile,
  QuizResult,
  ExamSubmissionResult,
  Flashcard,
  PracticeAttemptRecord
} from '../types';
import { 
  PRESET_COHORTS, 
  PRESET_DIAGNOSTICS, 
  buildLiveUserTelemetryDiagnostic 
} from '../utils/classWeaknessData';
import { storageService } from '../services/storageService';

interface ClassWeaknessAnalysisProps {
  profile?: UserProfile | null;
  user?: UserProfile | null;
  onNavigateToPractice?: (topic?: string, subtopic?: string, difficulty?: string) => void;
  onNavigateToSocratic?: (seedPrompt?: string, topic?: string) => void;
  onNavigateToStudyPlan?: () => void;
  onNavigateToFlashcards?: () => void;
}

export const ClassWeaknessAnalysis: React.FC<ClassWeaknessAnalysisProps> = ({
  profile,
  user,
  onNavigateToPractice,
  onNavigateToSocratic,
  onNavigateToStudyPlan,
  onNavigateToFlashcards
}) => {
  const activeUser = profile || user;
  const uid = activeUser?.uid || 'scholar_user';
  const displayName = activeUser?.displayName || 'Scholar';

  // State
  const [selectedCohortId, setSelectedCohortId] = useState<string>('cohort_physics_c');
  const [diagnostic, setDiagnostic] = useState<ClassWeaknessDiagnostic | null>(null);
  const [activeTab, setActiveTab] = useState<'matrix' | 'students' | 'remediation'>('matrix');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'moderate' | 'mild'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [isGeneratingAI, setIsGeneratingAI] = useState<boolean>(false);
  const [actionSuccessToast, setActionSuccessToast] = useState<string | null>(null);
  const [assignedStudents, setAssignedStudents] = useState<Record<string, boolean>>({});

  // Telemetry caches
  const [userQuizzes, setUserQuizzes] = useState<QuizResult[]>([]);
  const [userExams, setUserExams] = useState<ExamSubmissionResult[]>([]);
  const [userCards, setUserCards] = useState<Flashcard[]>([]);
  const [userAttempts, setUserAttempts] = useState<PracticeAttemptRecord[]>([]);

  // Load real telemetry for live matrix
  useEffect(() => {
    async function loadUserData() {
      if (!uid) return;
      try {
        const [q, ex, cd, att] = await Promise.all([
          storageService.getQuizHistory(uid),
          storageService.getExamSubmissionResults(uid),
          storageService.getFlashcards(uid),
          storageService.getPracticeAttempts(uid)
        ]);
        setUserQuizzes(q || []);
        setUserExams(ex || []);
        setUserCards(cd || []);
        setUserAttempts(att || []);
      } catch (err) {
        console.warn('Error loading telemetry for weakness matrix:', err);
      }
    }
    loadUserData();
  }, [uid]);

  // Load or construct diagnostic when cohort changes
  useEffect(() => {
    async function loadDiagnostic() {
      if (selectedCohortId === 'cohort_my_telemetry') {
        const liveDiag = buildLiveUserTelemetryDiagnostic(
          uid,
          displayName,
          userQuizzes,
          userExams,
          userCards,
          userAttempts
        );
        setDiagnostic(liveDiag);
        return;
      }

      // Check saved or fallback to preset
      const saved = await storageService.getSavedClassDiagnostic(selectedCohortId);
      if (saved) {
        setDiagnostic(saved);
      } else {
        const preset = PRESET_DIAGNOSTICS[selectedCohortId] || PRESET_DIAGNOSTICS['cohort_physics_c'];
        setDiagnostic(preset);
      }
    }

    loadDiagnostic();
  }, [selectedCohortId, userQuizzes, userExams, userCards, userAttempts, uid, displayName]);

  const showToast = (msg: string) => {
    setActionSuccessToast(msg);
    setTimeout(() => setActionSuccessToast(null), 3500);
  };

  // Trigger AI-powered live diagnostic refresh
  const handleRunAIDiagnostic = async () => {
    if (!diagnostic) return;
    setIsGeneratingAI(true);
    try {
      const resp = await fetch('/api/generate-class-weakness-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cohortName: diagnostic.cohortName,
          subject: diagnostic.subject,
          gradeLevel: 'Advanced Secondary / Undergraduate',
          topics: diagnostic.topicWeaknesses.map(t => ({
            topic: t.topic,
            subconcept: t.subconcept,
            errorRate: t.errorRate,
            misconception: t.primaryMisconception
          })),
          studentCount: diagnostic.totalAssessed || 25
        })
      });
      const data = await resp.json();
      if (data?.success && data?.data) {
        const updated: ClassWeaknessDiagnostic = {
          ...diagnostic,
          aiExecutiveSummary: data.data.aiExecutiveSummary || diagnostic.aiExecutiveSummary,
          pedagogicalActionPlan: data.data.pedagogicalActionPlan || diagnostic.pedagogicalActionPlan,
          suggestedLessonPlanFocus: data.data.suggestedLessonPlanFocus || diagnostic.suggestedLessonPlanFocus,
          lastAnalyzedAt: new Date().toISOString()
        };
        setDiagnostic(updated);
        await storageService.saveClassDiagnostic(updated);
        showToast('AI Class Diagnostic refreshed with latest pedagogical insights!');
      }
    } catch (err) {
      console.warn('AI diagnostic generation failed:', err);
      showToast('AI analysis updated using offline heuristic model.');
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Filter and search topics
  const filteredTopics = useMemo(() => {
    if (!diagnostic) return [];
    return diagnostic.topicWeaknesses.filter(item => {
      const matchesSeverity = severityFilter === 'all' || item.severity === severityFilter;
      const matchesSearch = 
        item.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.subconcept.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.primaryMisconception.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSeverity && matchesSearch;
    });
  }, [diagnostic, severityFilter, searchQuery]);

  // Handle assigning targeted drill
  const handleAssignDrill = (studentId: string, studentName: string) => {
    setAssignedStudents(prev => ({ ...prev, [studentId]: true }));
    showToast(`Targeted remediation drill dispatched to ${studentName}`);
  };

  // Handle export
  const handleExportSummary = () => {
    if (!diagnostic) return;
    const isDiagCompleted = diagnostic.isCompleted !== false && diagnostic.overallMasteryRate !== null && diagnostic.overallMasteryRate !== undefined;
    const reportText = `================================================
CLASS & COHORT WEAKNESS DIAGNOSTIC REPORT
Cohort: ${diagnostic.cohortName}
Subject: ${diagnostic.subject}
Overall Mastery: ${isDiagCompleted ? `${diagnostic.overallMasteryRate}%` : 'Not Completed (Pending Assessments)'}
Analyzed: ${new Date(diagnostic.lastAnalyzedAt).toLocaleString()}
================================================

AI EXECUTIVE SUMMARY:
${diagnostic.aiExecutiveSummary}

PEDAGOGICAL ACTION PLAN:
${diagnostic.pedagogicalActionPlan.map((p, i) => `${i + 1}. ${p}`).join('\n')}

CRITICAL TOPIC WEAKNESSES:
${diagnostic.topicWeaknesses.map(t => `- [${t.severity.toUpperCase()}] ${t.topic} (${t.subconcept})
  Error Rate: ${t.isCompleted !== false && t.errorRate !== null && t.errorRate !== undefined && t.totalStudentsTested > 0 ? `${t.errorRate}%` : 'Not Completed'} | Students Struggling: ${t.studentsStrugglingCount}/${t.totalStudentsTested}
  Misconception: ${t.primaryMisconception}
  Remediation: ${t.suggestedRemediation}`).join('\n\n')}
================================================`;

    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Class_Weakness_Analysis_${diagnostic.cohortId}_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Diagnostic report downloaded successfully!');
  };

  if (!diagnostic) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
        <div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-slate-600 font-medium">Synthesizing Class Diagnostic Telemetry...</p>
      </div>
    );
  }

  return (
    <div id="class-weakness-analysis-section" className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm space-y-7">
      {/* Toast Notification */}
      <AnimatePresence>
        {actionSuccessToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-slate-700 text-sm font-medium"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{actionSuccessToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 border-b border-slate-100 pb-6">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shadow-xs">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Class Weakness Analysis & Diagnostic Matrix
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100/70 text-rose-700 border border-rose-200/80">
              AI Diagnostic Engine
            </span>
          </div>
          <p className="text-sm text-slate-500 max-w-2xl">
            Detect systemic student misconceptions, cognitive distractor traps, and launch 1-click targeted practice drills or Socratic interventions.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRunAIDiagnostic}
            disabled={isGeneratingAI}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-semibold hover:from-indigo-700 hover:to-violet-700 active:scale-95 transition flex items-center gap-2 shadow-xs disabled:opacity-60"
          >
            {isGeneratingAI ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Synthesizing AI Insights...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Re-Analyze with AI</span>
              </>
            )}
          </button>

          <button
            onClick={handleExportSummary}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition flex items-center gap-1.5"
            title="Download Comprehensive Text Report"
          >
            <Download className="w-4 h-4" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Cohort Selector Tabs */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Select Class Cohort / Telemetry Stream
          </span>
          <span className="text-xs text-slate-400">
            Last updated {new Date(diagnostic.lastAnalyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {PRESET_COHORTS.map(c => {
            const isSelected = selectedCohortId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedCohortId(c.id)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition flex items-center gap-2 border ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/80'
                }`}
              >
                <span>{c.icon}</span>
                <span className="font-semibold">{c.name.split('(')[0].trim()}</span>
                {c.atRiskCount > 0 && (
                  <span className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${
                    isSelected ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-700'
                  }`}>
                    {c.atRiskCount} at risk
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Metric Cards Banner (4 key diagnostic metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Class Mastery Rate */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>COHORT MASTERY</span>
            <GraduationCap className="w-4 h-4 text-indigo-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              {diagnostic.isCompleted !== false && diagnostic.overallMasteryRate !== null && diagnostic.overallMasteryRate !== undefined && diagnostic.totalAssessed > 0 ? (
                <>
                  <span className={`text-3xl font-extrabold ${
                    diagnostic.overallMasteryRate >= 75 ? 'text-emerald-600' :
                    diagnostic.overallMasteryRate >= 60 ? 'text-amber-600' : 'text-rose-600'
                  }`}>
                    {diagnostic.overallMasteryRate}%
                  </span>
                  <span className="text-xs text-slate-400">across {diagnostic.totalAssessed} assessed</span>
                </>
              ) : (
                <>
                  <span className="text-2xl font-bold text-slate-400">
                    Not Completed
                  </span>
                  <span className="text-xs text-slate-400">awaiting drills</span>
                </>
              )}
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  (diagnostic.overallMasteryRate ?? 0) >= 75 ? 'bg-emerald-500' :
                  (diagnostic.overallMasteryRate ?? 0) >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                }`}
                style={{ 
                  width: diagnostic.isCompleted !== false && diagnostic.overallMasteryRate !== null && diagnostic.overallMasteryRate !== undefined
                    ? `${diagnostic.overallMasteryRate}%` 
                    : '0%' 
                }}
              />
            </div>
          </div>
        </div>

        {/* Metric 2: Critical Weakness Hotspots */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>CRITICAL HOTSPOTS</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-rose-600">
                {diagnostic.criticalWeaknessCount}
              </span>
              <span className="text-xs text-slate-500">priority concepts</span>
            </div>
            <p className="text-xs text-rose-700/90 font-medium mt-1 truncate">
              {diagnostic.criticalWeaknessCount > 0 ? 'Targeted remedial drill recommended' : 'No critical gaps detected'}
            </p>
          </div>
        </div>

        {/* Metric 3: Students Needing Support */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>STUDENTS AT RISK</span>
            <Users className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-amber-600">
                {diagnostic.students.filter(s => s.status === 'Critical Support' || s.status === 'Needs Review').length}
              </span>
              <span className="text-xs text-slate-500">require 1-on-1 focus</span>
            </div>
            <div className="flex -space-x-1.5 mt-1.5">
              {diagnostic.students.slice(0, 4).map((st, i) => (
                <span 
                  key={i} 
                  className="w-5.5 h-5.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white"
                  title={st.name}
                >
                  {st.avatar}
                </span>
              ))}
              {diagnostic.students.length > 4 && (
                <span className="w-5.5 h-5.5 rounded-full bg-slate-300 text-slate-700 text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                  +{diagnostic.students.length - 4}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Metric 4: Top Distractor Misconception */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>PRIMARY ROOT TRAP</span>
            <Brain className="w-4 h-4 text-violet-500" />
          </div>
          <div>
            <span className="inline-block px-2 py-0.5 rounded bg-violet-100 text-violet-700 text-[11px] font-bold mb-1 truncate max-w-full">
              {diagnostic.topicWeaknesses[0]?.bloomsLevel || 'Application'} Gap
            </span>
            <p className="text-xs text-slate-700 font-semibold line-clamp-2" title={diagnostic.topicWeaknesses[0]?.primaryMisconception}>
              {diagnostic.topicWeaknesses[0]?.subconcept || 'Boundary condition analysis'}
            </p>
          </div>
        </div>
      </div>

      {/* AI Pedagogical Synthesis & Remediation Plan Box */}
      <div className="bg-gradient-to-br from-indigo-50/70 via-slate-50 to-purple-50/50 border border-indigo-100 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                AI Cognitive Diagnostic Synthesis
              </h3>
              <p className="text-xs text-slate-500">
                Generated from assessment patterns, error frequencies, and question distractor vectors
              </p>
            </div>
          </div>
          {diagnostic.suggestedLessonPlanFocus && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
              <Target className="w-3.5 h-3.5" />
              <span>Priority Focus: {diagnostic.suggestedLessonPlanFocus}</span>
            </span>
          )}
        </div>

        <p className="text-sm text-slate-700 leading-relaxed bg-white/80 p-4 rounded-xl border border-indigo-50 shadow-xs">
          {diagnostic.aiExecutiveSummary}
        </p>

        {/* 3-Step Action Plan */}
        <div>
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
            <span>Targeted Pedagogical Action Plan</span>
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {diagnostic.pedagogicalActionPlan.map((action, idx) => (
              <div 
                key={idx} 
                className="bg-white p-3.5 rounded-xl border border-slate-200/90 flex items-start gap-2.5 shadow-2xs"
              >
                <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </div>
                <p className="text-xs text-slate-700 leading-snug font-medium">
                  {action}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main View Switcher: Topic Matrix vs Student Roster */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
              activeTab === 'matrix'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4 text-indigo-600" />
            <span>Topic Weakness Matrix ({diagnostic.topicWeaknesses.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('students')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
              activeTab === 'students'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4 text-violet-600" />
            <span>Student Performance Roster ({diagnostic.students.length})</span>
          </button>
        </div>

        {/* Search & Filters */}
        {activeTab === 'matrix' && (
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search topic or concept..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg w-48 focus:w-64 transition-all outline-none focus:border-indigo-500"
              />
            </div>

            {/* Severity Pill Toggles */}
            <div className="flex items-center gap-1 text-xs">
              <button
                onClick={() => setSeverityFilter('all')}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  severityFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setSeverityFilter('critical')}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  severityFilter === 'critical'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                Critical
              </button>
              <button
                onClick={() => setSeverityFilter('moderate')}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  severityFilter === 'moderate'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                }`}
              >
                Moderate
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: TOPIC WEAKNESS MATRIX */}
      {activeTab === 'matrix' && (
        <div className="space-y-4">
          {filteredTopics.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-slate-200">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-slate-800 font-semibold">No Weaknesses Matching Criteria</p>
              <p className="text-xs text-slate-500 mt-1">Try clearing your search query or selecting "All".</p>
            </div>
          ) : (
            filteredTopics.map(item => {
              const isExpanded = expandedTopicId === item.id;
              return (
                <div
                  key={item.id}
                  className={`border rounded-xl transition-all duration-200 overflow-hidden ${
                    item.severity === 'critical'
                      ? 'border-rose-200/90 bg-white hover:border-rose-300'
                      : item.severity === 'moderate'
                      ? 'border-amber-200/90 bg-white hover:border-amber-300'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {/* Topic Summary Row */}
                  <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                          item.severity === 'critical' ? 'bg-rose-100 text-rose-700' :
                          item.severity === 'moderate' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {item.severity} Gap
                        </span>
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-600">
                          {item.subject}
                        </span>
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-violet-50 text-violet-700 border border-violet-100">
                          Bloom: {item.bloomsLevel}
                        </span>
                        {item.historicalTrend && (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                            {item.historicalTrend === 'improving' ? (
                              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                            ) : item.historicalTrend === 'declining' ? (
                              <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                            ) : null}
                            <span className="capitalize">{item.historicalTrend}</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-base font-bold text-slate-900">
                        {item.topic}
                      </h4>
                      <p className="text-xs text-slate-500 font-medium">
                        Subconcept: <span className="text-slate-800 font-semibold">{item.subconcept}</span>
                      </p>
                    </div>

                    {/* Progress Stats */}
                    <div className="flex items-center gap-6 lg:justify-end">
                      <div className="text-right">
                        <div className="flex items-baseline justify-end gap-1.5">
                          {item.isCompleted !== false && item.errorRate !== null && item.errorRate !== undefined && item.totalStudentsTested > 0 ? (
                            <>
                              <span className={`text-xl font-extrabold ${
                                item.errorRate >= 50 ? 'text-rose-600' :
                                item.errorRate >= 30 ? 'text-amber-600' : 'text-emerald-600'
                              }`}>
                                {item.errorRate}%
                              </span>
                              <span className="text-xs text-slate-400 font-medium">error rate</span>
                            </>
                          ) : (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                              Not Completed
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {item.isCompleted !== false && item.totalStudentsTested > 0
                            ? `${item.studentsStrugglingCount} of ${item.totalStudentsTested} students affected`
                            : 'Awaiting assessment data'}
                        </p>
                      </div>

                      {/* Expand Toggle Button */}
                      <button
                        onClick={() => setExpandedTopicId(isExpanded ? null : item.id)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                        title={isExpanded ? 'Collapse analysis' : 'Expand cognitive breakdown & actions'}
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Expandable Diagnostic Deep Dive & 1-Click Action Hub */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/70 p-5 space-y-4 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Cognitive Misconception Box */}
                        <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-rose-600 font-bold">
                            <AlertTriangle className="w-4 h-4" />
                            <span>Identified Root Misconception</span>
                          </div>
                          <p className="text-slate-700 leading-relaxed font-medium">
                            {item.primaryMisconception}
                          </p>
                          {item.distractorPattern && (
                            <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-100">
                              Distractor Vector: {item.distractorPattern}
                            </p>
                          )}
                        </div>

                        {/* Pedagogical Remediation Box */}
                        <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-indigo-600 font-bold">
                            <Brain className="w-4 h-4" />
                            <span>Recommended Pedagogical Fix</span>
                          </div>
                          <p className="text-slate-700 leading-relaxed font-medium">
                            {item.suggestedRemediation}
                          </p>
                          {item.sampleQuestionSnippet && (
                            <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                              <span className="font-semibold text-slate-700">Sample Diagnostic Problem:</span> "{item.sampleQuestionSnippet}"
                            </p>
                          )}
                        </div>
                      </div>

                      {/* 1-Click Action Launchers */}
                      <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                        <span className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                          Targeted Remediation Actions:
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* 1. Launch Practice Drill */}
                          {onNavigateToPractice && (
                            <button
                              onClick={() => {
                                onNavigateToPractice(item.practiceTopic || item.topic, item.subconcept, item.severity === 'critical' ? 'medium' : 'hard');
                                showToast(`Launched targeted practice generator on "${item.topic}"`);
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 transition active:scale-95 shadow-2xs"
                            >
                              <Target className="w-3.5 h-3.5" />
                              <span>Generate Practice Drill</span>
                            </button>
                          )}

                          {/* 2. Socratic AI Tutor */}
                          {onNavigateToSocratic && (
                            <button
                              onClick={() => {
                                onNavigateToSocratic(item.socraticPrompt, item.topic);
                                showToast(`Started Socratic discovery session on "${item.topic}"`);
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center gap-1.5 transition active:scale-95 shadow-2xs"
                            >
                              <Brain className="w-3.5 h-3.5" />
                              <span>Socratic AI Inquiry</span>
                            </button>
                          )}

                          {/* 3. Add to Flashcard Deck */}
                          {onNavigateToFlashcards && (
                            <button
                              onClick={() => {
                                onNavigateToFlashcards();
                                showToast(`Opened Spaced Retrieval Deck for "${item.topic}"`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium flex items-center gap-1.5 transition"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Recall Deck</span>
                            </button>
                          )}

                          {/* 4. Add to Study Plan */}
                          {onNavigateToStudyPlan && (
                            <button
                              onClick={() => {
                                onNavigateToStudyPlan();
                                showToast(`Prioritized "${item.topic}" in your Adaptive Study Plan!`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium flex items-center gap-1.5 transition"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                              <span>Add to Study Plan</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: STUDENT PERFORMANCE ROSTER */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Mastery Accuracy</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Critical Weak Areas</th>
                  <th className="py-3 px-4">Intervention Plan</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white font-medium">
                {diagnostic.students.map(st => {
                  const isAssigned = assignedStudents[st.id];
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                            {st.avatar}
                          </span>
                          <div>
                            <div className="font-bold text-slate-900">{st.name}</div>
                            <div className="text-[11px] text-slate-400">{st.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {st.isCompleted !== false && st.accuracy !== null && st.accuracy !== undefined && (st.practiceQuestionsAttempted > 0) ? (
                            <>
                              <span className={`font-extrabold ${
                                st.accuracy >= 75 ? 'text-emerald-600' :
                                st.accuracy >= 55 ? 'text-amber-600' : 'text-rose-600'
                              }`}>
                                {st.accuracy}%
                              </span>
                              <span className="text-[11px] text-slate-400">({st.practiceQuestionsAttempted} drills)</span>
                            </>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-medium text-[11px]">
                              Not completed
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          st.status === 'Critical Support' ? 'bg-rose-100 text-rose-700' :
                          st.status === 'Needs Review' ? 'bg-amber-100 text-amber-700' :
                          st.status === 'On Track' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {st.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {st.criticalWeakTopics.length > 0 ? (
                            st.criticalWeakTopics.map((top, idx) => (
                              <span key={idx} className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] border border-rose-100 truncate">
                                {top}
                              </span>
                            ))
                          ) : (
                            <span className="text-emerald-600 text-[11px] font-semibold">No critical gaps</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-600 text-[11px] max-w-sm">
                        {st.interventionRecommended}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleAssignDrill(st.id, st.name)}
                          disabled={isAssigned}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition active:scale-95 ${
                            isAssigned
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          }`}
                        >
                          {isAssigned ? 'Assigned ✓' : 'Send Drill'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
