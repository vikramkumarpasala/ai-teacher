export type LearningMode = 'dashboard' | 'planner' | 'practice' | 'exam' | 'socratic' | 'recall' | 'quiz' | 'paths' | 'profile' | 'login';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string;
  photoURL?: string;
  isAnonymous?: boolean;
  xp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  streakFreezeCount: number;
  dailyGoalMinutes: number;
  todayMinutesStudied: number;
  totalMinutesStudied?: number;
  dailyStudyHistory?: Record<string, number>; // { 'YYYY-MM-DD': minutes }
  lastStreakUpdated?: string;
  badges: Badge[];
  savedTopics: string[];
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: string;
  category: 'streak' | 'recall' | 'quiz' | 'socratic' | 'mastery';
}

export interface UploadedAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  category: 'image' | 'document' | 'code' | 'pdf' | 'other';
  previewUrl?: string;
  base64Data?: string;
  mimeType?: string;
  textContent?: string;
  lineCount?: number;
}

export interface SocraticMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  attachments?: UploadedAttachment[];
  pedagogicalMeta?: {
    conceptIdentified?: string;
    guidingQuestions?: string[];
    hintLevelAvailable?: number;
    hints?: string[];
    understandingRating?: number; // 1 to 10
    bloomsLevel?: 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create';
    encouragement?: string;
  };
}

export interface SocraticSession {
  id: string;
  userId: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Master';
  messages: SocraticMessage[];
  createdAt: number;
  updatedAt: number;
  masteryScore: number;
  summaryKeyTakeaways: string[];
}

// Spaced Repetition / Active Recall Card
export interface Flashcard {
  id: string;
  userId: string;
  deckId?: string;
  topic: string;
  subject?: string;
  category?: string;
  front: string; // Prompt / Question
  back: string; // Answer / Explanation
  keyConcept: string;
  hint?: string;
  // SuperMemo SM-2 Spaced Repetition algorithm fields
  interval: number; // in days
  repetition: number;
  easeFactor: number; // default 2.5
  dueDate: string; // ISO string or YYYY-MM-DD
  lastReviewed?: string;
  history: {
    reviewedAt: string;
    grade: number; // 0 to 5 (0: blackout, 3: pass with effort, 5: perfect instant recall)
  }[];
}

export interface Deck {
  id: string;
  userId: string;
  title: string;
  description: string;
  topic: string;
  cardCount: number;
  createdAt: number;
  colorTheme: string;
}

export interface AdaptiveQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  hint: string;
  difficulty: 1 | 2 | 3 | 4 | 5; // Adaptive scale (1: Recall -> 5: Grandmaster Critical Evaluation)
  bloomsCategory: 'Recall' | 'Conceptual' | 'Application' | 'Synthesis' | 'Critical Evaluation';
  socraticReflection: string; // Follow-up deep thought question
  adaptationReason?: string; // e.g. "Ramped up to Level 4 due to consecutive fast correct answers"
}

export interface QuizResult {
  id: string;
  userId: string;
  topic: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  accuracyByDifficulty: Record<string, { correct: number; total: number }>;
  xpEarned: number;
  completedAt: string;
  diagnosticAdvice: string;
  strengths: string[];
  weakAreas: string[];
  difficultyTrajectory?: number[]; // [3, 4, 5, 4, 5]
  finalEstimatedAbility?: number; // IRT Theta / ELO score (e.g. 1850)
  highestDifficultyCleared?: number;
}

export interface CourseModule {
  id: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  learningObjectives: string[];
  socraticSeedPrompt: string;
  flashcardPrompts: string[];
  completed: boolean;
  score?: number;
}

export interface LearningPath {
  id: string;
  userId: string;
  topic: string;
  subject?: string;
  category?: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  overview: string;
  modules: CourseModule[];
  createdAt: number;
  progressPercentage: number;
  tags: string[];
}

export interface DailyActivityLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  minutesSpent: number;
  xpGained: number;
  activitiesCompleted: {
    socraticInteractions: number;
    cardsReviewed: number;
    quizzesCompleted: number;
    modulesFinished: number;
  };
}

// Personalized Study Plan interfaces
export interface StudyPlanTask {
  id: string;
  title: string;
  topic: string;
  subject?: string;
  type: 'concept_deep_dive' | 'active_recall' | 'practice_quiz' | 'problem_solving' | 'review' | 'mock_exam';
  durationMinutes: number;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  guidanceNotes?: string;
  socraticSeedPrompt?: string;
}

export interface StudyPlanDay {
  dayNumber: number;
  dateLabel: string; // e.g. "Day 1: Mon, Oct 24"
  theme: string;
  focusSubject: string;
  estimatedMinutes: number;
  completedMinutes?: number;
  tasks: StudyPlanTask[];
  dailyProTip: string;
  reflectionQuestion?: string;
}

export interface StudyPlanMilestone {
  dayTarget: number;
  title: string;
  description: string;
  isReached?: boolean;
}

export interface StudyPlan {
  id: string;
  userId: string;
  title: string;
  examName: string;
  examDate?: string;
  daysRemaining?: number;
  dailyHoursAvailable: number;
  totalDurationDays: number;
  weakSubjects: string[];
  strongSubjects: string[];
  learningPace: 'Intensive Sprint' | 'Balanced Regular' | 'Light Habit';
  methodologyFocus: string[];
  strategySummary: string;
  days: StudyPlanDay[];
  milestones: StudyPlanMilestone[];
  createdAt: number;
  updatedAt: number;
  overallProgress: number; // 0 to 100
}

// ---------------- EXAM MODE / SIMULATION TYPES ----------------
export type ExamQuestionType = 'single_choice' | 'multi_choice' | 'numerical';
export type ExamDifficulty = 'easy' | 'medium' | 'hard';
export type ExamPresetType = 'mock_final' | 'competitive_stem' | 'medical_usmle' | 'standardized_aptitude' | 'custom';

export interface ExamQuestion {
  id: string;
  sectionId: string;
  sectionTitle: string;
  question: string;
  type: ExamQuestionType;
  options?: string[]; // For single_choice and multi_choice
  correctAnswer: number | number[] | string; // index 0..n, array of indices, or string number
  explanation: string;
  hint?: string;
  difficulty: ExamDifficulty;
  marks: number;
  negativeMarks: number;
  subjectTopic: string;
  socraticSeedPrompt?: string;
}

export interface ExamSection {
  id: string;
  title: string;
  description: string;
  questionCount: number;
  marksWeight: number;
  subjectFocus: string;
}

export interface SimulatedExam {
  id: string;
  userId: string;
  title: string;
  topic: string;
  examType: ExamPresetType;
  durationMinutes: number;
  totalMarks: number;
  totalQuestions: number;
  instructions: string[];
  sections: ExamSection[];
  questions: ExamQuestion[];
  questionDistribution: {
    easyCount: number;
    mediumCount: number;
    hardCount: number;
    bySection: Record<string, number>;
  };
  markingScheme: {
    correctPoints: number;
    negativePenalty: number;
    allowNegative: boolean;
  };
  createdAt: number;
}

export interface SectionalPerformance {
  sectionId: string;
  sectionTitle: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  totalMarks: number;
  marksEarned: number;
  accuracy: number;
  timeSpentSeconds: number;
}

export interface QuestionAnalysis {
  questionId: string;
  userResponse: number | number[] | string | null;
  isCorrect: boolean;
  isPartial?: boolean;
  scoreAwarded: number;
  timeSpentSeconds: number;
  flaggedForReview: boolean;
}

export interface ExamSubmissionResult {
  id: string;
  userId: string;
  examId: string;
  examTitle: string;
  topic: string;
  examType: ExamPresetType;
  durationMinutes: number;
  timeTakenSeconds: number;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  score: number;
  totalMarks: number;
  percentage: number;
  estimatedPercentile: number; // e.g. 94th Percentile
  grade: string; // 'A+', 'A', 'B', 'C', 'Need Review'
  accuracy: number;
  sectionalPerformance: SectionalPerformance[];
  questionAnalysis: QuestionAnalysis[];
  strengths: string[];
  weakAreas: string[];
  diagnosticSummary: string;
  proctorNotes?: {
    tabSwitches: number;
    submittedPrematurely: boolean;
  };
  completedAt: string;
}

export type PracticeDifficulty = 'easy' | 'medium' | 'hard' | 'mastery';
export type PracticeQuestionFormat = 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'numerical' | 'concept_synthesis';

export interface PracticeQuestion {
  id: string;
  topic: string;
  subtopic?: string;
  difficulty: PracticeDifficulty;
  format: PracticeQuestionFormat;
  question: string;
  options?: string[]; // for multiple_choice & true_false
  correctAnswer: number | string | boolean; // index for MC, string for text/fill, boolean for TF
  explanation: string;
  whyDistractorsFail?: string[];
  stepByStepSolution?: string[];
  hint: string;
  formulaOrRule?: string;
  socraticSeedPrompt?: string;
  tags?: string[];
  createdAt?: number;
}

export interface PracticeAttemptRecord {
  id: string;
  questionId: string;
  topic: string;
  difficulty: PracticeDifficulty;
  format: PracticeQuestionFormat;
  question: string;
  userAnswer: string | number | boolean;
  correctAnswer: string | number | boolean;
  isCorrect: boolean;
  timeSpentSeconds: number;
  attemptedAt: string;
  notes?: string;
}

export interface PracticeSessionSummary {
  topic: string;
  difficulty: PracticeDifficulty;
  totalAnswered: number;
  correctCount: number;
  incorrectCount: number;
  currentStreak: number;
  bestStreak: number;
  accuracy: number;
  xpEarned: number;
  totalTimeSeconds: number;
}

// ---------------- CLASS & TOPIC WEAKNESS ANALYSIS TYPES ----------------
export type WeaknessSeverity = 'critical' | 'moderate' | 'mild';
export type BloomsTaxonomyLevel = 'Recall' | 'Conceptual' | 'Application' | 'Analysis' | 'Synthesis' | 'Evaluation';

export interface TopicWeaknessItem {
  id: string;
  topic: string;
  subconcept: string;
  subject: string;
  errorRate?: number | null; // 0 to 100% or null/undefined when not completed
  averageScore?: number | null; // 0 to 100%
  studentsStrugglingCount: number;
  totalStudentsTested: number;
  isCompleted?: boolean;
  severity: WeaknessSeverity;
  bloomsLevel: BloomsTaxonomyLevel;
  primaryMisconception: string;
  distractorPattern: string;
  suggestedRemediation: string;
  socraticPrompt: string;
  practiceTopic: string;
  historicalTrend?: 'improving' | 'declining' | 'stagnant';
  sampleQuestionSnippet?: string;
}

export interface StudentAtRiskRecord {
  id: string;
  name: string;
  avatar: string;
  email: string;
  accuracy?: number | null; // 0 to 100% or null/undefined when not completed
  overallScore?: number | null;
  isCompleted?: boolean;
  criticalWeakTopics: string[];
  strongTopics: string[];
  practiceQuestionsAttempted: number;
  status: 'Critical Support' | 'Needs Review' | 'On Track' | 'Excelling';
  lastAssessed: string;
  interventionRecommended: string;
  studyTimeMinutes?: number;
}

export interface ClassCohort {
  id: string;
  name: string;
  subject: string;
  gradeLevel: string;
  studentCount: number;
  averageAccuracy?: number | null;
  assessmentsCompleted: number;
  isCompleted?: boolean;
  atRiskCount: number;
  topWeakness: string;
  icon?: string;
}

export interface ClassWeaknessDiagnostic {
  cohortId: string;
  cohortName: string;
  subject: string;
  overallMasteryRate?: number | null; // 0 to 100 or null when not completed
  isCompleted?: boolean;
  totalAssessed: number;
  criticalWeaknessCount: number;
  aiExecutiveSummary: string;
  pedagogicalActionPlan: string[];
  topicWeaknesses: TopicWeaknessItem[];
  students: StudentAtRiskRecord[];
  lastAnalyzedAt: string;
  suggestedLessonPlanFocus?: string;
}

