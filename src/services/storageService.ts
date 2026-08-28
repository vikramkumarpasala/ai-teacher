import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  deleteDoc, 
  updateDoc 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  UserProfile, 
  Flashcard, 
  Deck, 
  SocraticSession, 
  QuizResult, 
  LearningPath,
  Badge,
  StudyPlan,
  SimulatedExam,
  ExamSubmissionResult,
  PracticeAttemptRecord,
  PracticeSessionSummary,
  ClassWeaknessDiagnostic,
  ClassCohort
} from '../types';

export const INITIAL_BADGES: Badge[] = [
  {
    id: 'badge_first_step',
    title: 'Socratic Spark',
    description: 'Began your first interactive inquiry with Socrates AI',
    icon: '✨',
    category: 'socratic',
  },
  {
    id: 'badge_streak_3',
    title: '3-Day Momentum',
    description: 'Maintained a 3-day active learning streak',
    icon: '🔥',
    category: 'streak',
  },
  {
    id: 'badge_streak_7',
    title: 'Cognitive Habit',
    description: 'Completed a 7-day daily study streak',
    icon: '⚡',
    category: 'streak',
  },
  {
    id: 'badge_recall_master',
    title: 'Retrieval Champion',
    description: 'Reviewed 20+ active recall flashcards with SuperMemo SM-2',
    icon: '🧠',
    category: 'recall',
  },
  {
    id: 'badge_quiz_ace',
    title: 'Adaptive Mind',
    description: 'Conquered a Level 4+ Adaptive Quiz with 80%+ accuracy',
    icon: '🎯',
    category: 'quiz',
  },
  {
    id: 'badge_polymath',
    title: 'Curriculum Architect',
    description: 'Generated and explored a custom AI learning roadmap',
    icon: '🗺️',
    category: 'mastery',
  },
];

const LOCAL_STORAGE_KEY_PREFIX = 'eduflow_ai_';

// Helper for local storage fallbacks
function getLocalItem<T>(key: string, defaultVal: T): T {
  try {
    const item = localStorage.getItem(LOCAL_STORAGE_KEY_PREFIX + key);
    return item ? JSON.parse(item) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocalItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.warn('Local storage write failed:', err);
  }
}

// Deep clean object to remove undefined values for Firestore compatibility
function cleanForFirestore<T extends Record<string, any>>(obj: T): any {
  const result: any = {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== undefined) {
      if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
        result[key] = cleanForFirestore(val);
      } else if (Array.isArray(val)) {
        result[key] = val.map(item => (typeof item === 'object' && item !== null ? cleanForFirestore(item) : item));
      } else {
        result[key] = val;
      }
    }
  }
  return result;
}

// Calculate exact difference in calendar days between two YYYY-MM-DD strings
function getDaysBetween(dateStr1: string, dateStr2: string): number {
  try {
    const [y1, m1, d1] = dateStr1.split('-').map(Number);
    const [y2, m2, d2] = dateStr2.split('-').map(Number);
    const d1Utc = Date.UTC(y1, m1 - 1, d1);
    const d2Utc = Date.UTC(y2, m2 - 1, d2);
    return Math.round((d2Utc - d1Utc) / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
}

export const storageService = {
  // --- SUPERMEMO SM-2 ALGORITHM ---
  /**
   * SuperMemo SM-2 Spaced Repetition calculation
   * @param card current flashcard state
   * @param grade 0 to 5 user performance grade (5 = perfect recall, 3 = pass, <3 = fail)
   */
  calculateNextReview(card: Flashcard, grade: number): { interval: number; repetition: number; easeFactor: number; dueDate: string } {
    let repetition = card.repetition || 0;
    let interval = card.interval || 0;
    let easeFactor = card.easeFactor || 2.5;

    if (grade >= 3) {
      if (repetition === 0) {
        interval = 1;
      } else if (repetition === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * easeFactor);
      }
      repetition += 1;
    } else {
      repetition = 0;
      interval = 1;
    }

    // New Ease Factor formula: EF' = EF + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))
    easeFactor = easeFactor + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02));
    if (easeFactor < 1.3) easeFactor = 1.3;

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + interval);
    const dueDate = nextDate.toISOString().split('T')[0];

    return {
      interval,
      repetition,
      easeFactor: Math.round(easeFactor * 100) / 100,
      dueDate,
    };
  },

  // --- USER PROFILE & STREAK ---
  async getUserProfile(uid: string): Promise<UserProfile> {
    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Try to load from Firestore first
    try {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as Partial<UserProfile>;
        
        // Re-evaluate daily streak status on load
        let streakDays = typeof data.streakDays === 'number' ? data.streakDays : 1;
        let streakFreezeCount = typeof data.streakFreezeCount === 'number' ? data.streakFreezeCount : 1;
        const lastActive = data.lastActiveDate || todayStr;
        const daysSinceActive = getDaysBetween(lastActive, todayStr);

        let todayMinutes = typeof data.todayMinutesStudied === 'number' ? data.todayMinutesStudied : 0;
        if (daysSinceActive > 0) {
          // New day, reset today's study counter
          todayMinutes = 0;
        }

        // If more than 1 day missed since last active
        if (daysSinceActive > 1) {
          if (daysSinceActive === 2 && streakFreezeCount > 0) {
            // Protected by 1 freeze
            streakFreezeCount -= 1;
          } else {
            // Streak broken
            streakDays = 1;
          }
        }

        const profile: UserProfile = {
          uid,
          email: data.email || null,
          displayName: data.displayName || 'Curious Learner',
          photoURL: data.photoURL || undefined,
          isAnonymous: !!data.isAnonymous,
          xp: typeof data.xp === 'number' ? data.xp : 150,
          level: typeof data.level === 'number' ? data.level : Math.floor((data.xp || 150) / 200) + 1,
          streakDays: Math.max(1, streakDays),
          lastActiveDate: lastActive,
          streakFreezeCount: Math.max(0, streakFreezeCount),
          dailyGoalMinutes: typeof data.dailyGoalMinutes === 'number' ? data.dailyGoalMinutes : 15,
          todayMinutesStudied: todayMinutes,
          totalMinutesStudied: typeof data.totalMinutesStudied === 'number' ? data.totalMinutesStudied : Math.max(todayMinutes, Math.round(((data.xp || 150) / 200) * 15)),
          dailyStudyHistory: (data.dailyStudyHistory && typeof data.dailyStudyHistory === 'object') ? data.dailyStudyHistory : { [todayStr]: todayMinutes },
          badges: Array.isArray(data.badges) && data.badges.length > 0 ? data.badges : INITIAL_BADGES.map((b, i) => i === 0 ? { ...b, unlockedAt: todayStr } : b),
          savedTopics: Array.isArray(data.savedTopics) ? data.savedTopics : ['Cognitive Science', 'Quantum Computing', 'Artificial Intelligence'],
        };

        // Cache locally
        setLocalItem(`user_${uid}`, profile);
        return profile;
      }
    } catch (err) {
      console.warn('Firestore fetch user failed, attempting local cache fallback:', err);
    }

    // 2. Fallback to local storage
    const cached = getLocalItem<UserProfile | null>(`user_${uid}`, null);
    if (cached && typeof cached.xp === 'number') {
      return cached;
    }

    // 3. New Profile Default
    const newProfile: UserProfile = {
      uid,
      email: null,
      displayName: 'Curious Learner',
      xp: 150,
      level: 1,
      streakDays: 1,
      lastActiveDate: todayStr,
      streakFreezeCount: 1,
      dailyGoalMinutes: 15,
      todayMinutesStudied: 0,
      badges: INITIAL_BADGES.map((b, i) => i === 0 ? { ...b, unlockedAt: todayStr } : b),
      savedTopics: ['Cognitive Science', 'Quantum Computing', 'Artificial Intelligence'],
    };

    setLocalItem(`user_${uid}`, newProfile);
    // Asynchronously ensure it exists in Firestore without blocking
    this.saveUserProfile(newProfile).catch(() => {});
    return newProfile;
  },

  async saveUserProfile(profile: UserProfile): Promise<void> {
    const sanitized: UserProfile = {
      uid: profile.uid,
      email: profile.email || null,
      displayName: profile.displayName || 'Curious Learner',
      photoURL: profile.photoURL || undefined,
      isAnonymous: !!profile.isAnonymous,
      xp: Math.max(0, typeof profile.xp === 'number' ? profile.xp : 150),
      level: Math.max(1, typeof profile.level === 'number' ? profile.level : Math.floor((profile.xp || 150) / 200) + 1),
      streakDays: Math.max(1, typeof profile.streakDays === 'number' ? profile.streakDays : 1),
      lastActiveDate: profile.lastActiveDate || new Date().toISOString().split('T')[0],
      streakFreezeCount: Math.max(0, typeof profile.streakFreezeCount === 'number' ? profile.streakFreezeCount : 0),
      dailyGoalMinutes: Math.max(5, typeof profile.dailyGoalMinutes === 'number' ? profile.dailyGoalMinutes : 15),
      todayMinutesStudied: Math.max(0, typeof profile.todayMinutesStudied === 'number' ? profile.todayMinutesStudied : 0),
      badges: profile.badges || INITIAL_BADGES,
      savedTopics: profile.savedTopics || ['Cognitive Science', 'Quantum Computing', 'Artificial Intelligence'],
    };

    // Save to local storage first for instant feedback
    setLocalItem(`user_${profile.uid}`, sanitized);

    // Save to Firestore with clean payload
    try {
      const userRef = doc(db, 'users', profile.uid);
      const firestorePayload = cleanForFirestore({
        ...sanitized,
        email: sanitized.email || null,
        photoURL: sanitized.photoURL || null,
        lastUpdated: new Date().toISOString(),
      });
      await setDoc(userRef, firestorePayload, { merge: true });
    } catch (err) {
      console.error('Firestore save user failed:', err);
    }
  },

  async recordActivity(profile: UserProfile, xpGained: number, minutesStudied: number = 2): Promise<UserProfile> {
    const todayStr = new Date().toISOString().split('T')[0];
    const updated: UserProfile = { ...profile };

    // Update XP and Level
    updated.xp = (updated.xp || 0) + Math.max(0, xpGained);
    updated.level = Math.floor(updated.xp / 200) + 1;

    // Days difference calculation
    const lastActive = updated.lastActiveDate || todayStr;
    const diffDays = getDaysBetween(lastActive, todayStr);

    if (diffDays === 0) {
      // Same day activity: accumulate minutes studied
      updated.todayMinutesStudied = (updated.todayMinutesStudied || 0) + minutesStudied;
    } else if (diffDays === 1) {
      // Consecutive day! Increment streak
      updated.streakDays = (updated.streakDays || 1) + 1;
      updated.todayMinutesStudied = minutesStudied;
      updated.lastActiveDate = todayStr;
    } else {
      // Missed at least one day
      if (diffDays === 2 && updated.streakFreezeCount && updated.streakFreezeCount > 0) {
        // Used streak freeze shield to protect
        updated.streakFreezeCount -= 1;
        updated.streakDays = (updated.streakDays || 1) + 1;
      } else {
        // Streak resets to 1 (active today)
        updated.streakDays = 1;
      }
      updated.todayMinutesStudied = minutesStudied;
      updated.lastActiveDate = todayStr;
    }

    // Check & Unlock Badges
    updated.badges = (updated.badges || INITIAL_BADGES).map(badge => {
      if (badge.unlockedAt) return badge;
      let shouldUnlock = false;
      if (badge.id === 'badge_first_step') shouldUnlock = true;
      if (badge.id === 'badge_streak_3' && updated.streakDays >= 3) shouldUnlock = true;
      if (badge.id === 'badge_streak_7' && updated.streakDays >= 7) shouldUnlock = true;
      if (badge.id === 'badge_quiz_ace' && updated.xp >= 400) shouldUnlock = true;
      if (badge.id === 'badge_polymath' && (updated.savedTopics || []).length >= 3) shouldUnlock = true;

      if (shouldUnlock) {
        return { ...badge, unlockedAt: todayStr };
      }
      return badge;
    });

    await this.saveUserProfile(updated);
    return updated;
  },

  // --- FLASHCARDS ---
  async getFlashcards(userId: string): Promise<Flashcard[]> {
    try {
      const q = query(collection(db, 'flashcards'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      const cards: Flashcard[] = [];
      querySnapshot.forEach((d) => {
        cards.push({ ...d.data(), id: d.id } as Flashcard);
      });
      if (cards.length > 0) {
        setLocalItem(`cards_${userId}`, cards);
        return cards;
      }
    } catch (err) {
      console.warn('Firestore fetch cards error:', err);
    }
    
    // Default starter cards if none exist
    const local = getLocalItem<Flashcard[]>(`cards_${userId}`, []);
    if (local.length > 0) return local;

    const defaultCards: Flashcard[] = [
      {
        id: 'card_math_1',
        userId,
        topic: 'Linear Algebra & Calculus',
        subject: 'Mathematics',
        category: 'Mathematics',
        front: 'What is the geometric meaning of the Determinant of a 2x2 matrix?',
        back: 'The determinant represents the signed area scaling factor of the parallelogram spanned by the matrix column vectors when transforming the coordinate plane.',
        keyConcept: 'Determinant Area Scaling',
        hint: 'Think about how unit area [0,1]x[0,1] changes after linear transformation.',
        interval: 1,
        repetition: 0,
        easeFactor: 2.5,
        dueDate: new Date().toISOString().split('T')[0],
        history: [],
      },
      {
        id: 'card_history_1',
        userId,
        topic: 'World History',
        subject: 'History',
        category: 'History',
        front: 'What was the significance of the Rosetta Stone discovery in 1799?',
        back: 'It provided the trilingual inscription (Hieroglyphs, Demotic, and Ancient Greek) that enabled Jean-François Champollion to decipher ancient Egyptian hieroglyphic script.',
        keyConcept: 'Epigraphic Decipherment',
        hint: 'Trilingual decree unlocking hieroglyphics.',
        interval: 1,
        repetition: 0,
        easeFactor: 2.5,
        dueDate: new Date().toISOString().split('T')[0],
        history: [],
      },
      {
        id: 'card_science_1',
        userId,
        topic: 'Quantum Physics',
        subject: 'Science',
        category: 'Science',
        front: 'What does the Heisenberg Uncertainty Principle state mathematically for position and momentum?',
        back: 'Δx · Δp ≥ ℏ / 2. It establishes a fundamental quantum limit: the more precisely the position of a particle is determined, the less precisely its momentum can be known.',
        keyConcept: 'Heisenberg Uncertainty Limit',
        hint: 'Non-commuting observables inequality.',
        interval: 2,
        repetition: 1,
        easeFactor: 2.5,
        dueDate: new Date().toISOString().split('T')[0],
        history: [],
      },
      {
        id: 'card_cs_1',
        userId,
        topic: 'Algorithms & Data Structures',
        subject: 'Computer Science',
        category: 'Computer Science',
        front: 'Why does QuickSort have an average runtime of O(n log n) but a worst-case of O(n²)?',
        back: 'When partition pivots split arrays into roughly equal halves, recursion depth is log n with O(n) work per level. If the pivot chosen is always the extreme minimum or maximum, depth degenerates to n levels, yielding O(n²).',
        keyConcept: 'Partition Pivot Degeneracy',
        hint: 'Think about pivot balance and tree recursion depth.',
        interval: 3,
        repetition: 1,
        easeFactor: 2.6,
        dueDate: new Date().toISOString().split('T')[0],
        history: [],
      },
      {
        id: 'card_cog_1',
        userId,
        topic: 'Cognitive Science',
        subject: 'Cognitive Science',
        category: 'Cognitive Science',
        front: 'What is the "Testing Effect" in cognitive psychology?',
        back: 'The phenomenon where actively retrieving information from memory produces significantly stronger retention and neural pathway consolidation than passive rereading or highlighting.',
        keyConcept: 'Active Retrieval Consolidation',
        hint: 'Think about recall practice vs passive review.',
        interval: 1,
        repetition: 0,
        easeFactor: 2.5,
        dueDate: new Date().toISOString().split('T')[0],
        history: [],
      }
    ];

    setLocalItem(`cards_${userId}`, defaultCards);
    return defaultCards;
  },

  async saveFlashcard(card: Flashcard): Promise<void> {
    try {
      const cardRef = doc(db, 'flashcards', card.id);
      await setDoc(cardRef, card, { merge: true });
    } catch (err) {
      console.warn('Firestore save card error:', err);
    }

    const current = getLocalItem<Flashcard[]>(`cards_${card.userId}`, []);
    const idx = current.findIndex(c => c.id === card.id);
    if (idx >= 0) {
      current[idx] = card;
    } else {
      current.push(card);
    }
    setLocalItem(`cards_${card.userId}`, current);
  },

  async deleteFlashcard(userId: string, cardId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'flashcards', cardId));
    } catch (err) {
      console.warn('Firestore delete card error:', err);
    }
    const current = getLocalItem<Flashcard[]>(`cards_${userId}`, []);
    const filtered = current.filter(c => c.id !== cardId);
    setLocalItem(`cards_${userId}`, filtered);
  },

  // --- LEARNING PATHS ---
  async getLearningPaths(userId: string): Promise<LearningPath[]> {
    try {
      const q = query(collection(db, 'courses'), where('userId', '==', userId));
      const snap = await getDocs(q);
      const paths: LearningPath[] = [];
      snap.forEach(d => {
        paths.push({ ...d.data(), id: d.id } as LearningPath);
      });
      if (paths.length > 0) {
        setLocalItem(`paths_${userId}`, paths);
        return paths;
      }
    } catch (err) {
      console.warn('Firestore fetch courses error:', err);
    }
    // Default starter paths if none exist
    const local = getLocalItem<LearningPath[]>(`paths_${userId}`, []);
    if (local.length > 0) return local;

    const defaultPaths: LearningPath[] = [
      {
        id: 'path_math_1',
        userId,
        topic: 'Linear Algebra & Matrix Transformations',
        subject: 'Mathematics',
        category: 'Mathematics',
        level: 'Intermediate',
        overview: 'Master vector spaces, linear mappings, matrix factorizations, eigenvalues, and SVD decomposition for modern computing.',
        createdAt: Date.now() - 86400000 * 3,
        progressPercentage: 40,
        tags: ['Mathematics', 'Linear Algebra', 'Vector Spaces', 'Eigenvalues'],
        modules: [
          {
            id: 'mod_m1',
            title: 'Vector Spaces, Subspaces & Basis',
            summary: 'Understanding linear combinations, span, linear independence, and basis dimensions.',
            estimatedMinutes: 25,
            learningObjectives: ['Define linear combinations and span', 'Test vectors for linear independence'],
            socraticSeedPrompt: 'How does the dimension of a vector space constrain the number of linearly independent vectors it can contain?',
            flashcardPrompts: ['Define Basis of a vector space', 'What is the Rank-Nullity Theorem?'],
            completed: true,
            score: 95,
          },
          {
            id: 'mod_m2',
            title: 'Matrix Transformations & Determinants',
            summary: 'Geometric intuition for linear mappings, nullspace, column space, and geometric area scaling.',
            estimatedMinutes: 30,
            learningObjectives: ['Compute determinants and understand geometric orientation', 'Map column space vs null space'],
            socraticSeedPrompt: 'Why does a zero determinant indicate that the matrix compresses space into a lower dimension?',
            flashcardPrompts: ['What happens to volume under det(A)?', 'Define Orthogonal Matrix'],
            completed: false,
          },
          {
            id: 'mod_m3',
            title: 'Eigenvalues & Diagonalization',
            summary: 'Spectral theorem, characteristic equations, and coordinate transformations.',
            estimatedMinutes: 35,
            learningObjectives: ['Calculate eigenvalues from det(A - λI) = 0', 'Diagonalize symmetric matrices'],
            socraticSeedPrompt: 'What is the physical interpretation of an eigenvector during repeated matrix multiplication?',
            flashcardPrompts: ['Define Eigenvalue & Eigenvector', 'Explain Singular Value Decomposition'],
            completed: false,
          },
        ],
      },
      {
        id: 'path_history_1',
        userId,
        topic: 'The Scientific Revolution & Enlightenment',
        subject: 'History',
        category: 'History',
        level: 'Beginner',
        overview: 'Examine how empiricism, heliocentrism, and philosophical inquiry reshaped human civilization from 1543 to the late 18th century.',
        createdAt: Date.now() - 86400000 * 2,
        progressPercentage: 50,
        tags: ['History', 'Enlightenment', 'Philosophy', 'Science History'],
        modules: [
          {
            id: 'mod_h1',
            title: 'From Geocentrism to Heliocentrism',
            summary: 'Copernicus, Kepler, and Galileo challenging Aristotelian-Ptolemaic cosmology.',
            estimatedMinutes: 20,
            learningObjectives: ['Trace the shift from Earth-centered models to Keplerian elliptical orbits'],
            socraticSeedPrompt: 'How did Galileo’s telescope observations directly contradict Ptolemaic cosmology?',
            flashcardPrompts: ['What were Kepler’s Three Laws?', 'Who was Tycho Brahe?'],
            completed: true,
            score: 90,
          },
          {
            id: 'mod_h2',
            title: 'The Rise of the Empirical Method',
            summary: 'Francis Bacon and René Descartes establishing the foundations of modern scientific epistemology.',
            estimatedMinutes: 25,
            learningObjectives: ['Contrast Baconian inductive empiricism with Cartesian deductive rationalism'],
            socraticSeedPrompt: 'In what ways did Bacon’s Novum Organum revolutionize scientific investigation?',
            flashcardPrompts: ['Define Empirical Inductivism', 'What is Cogito, ergo sum?'],
            completed: false,
          },
        ],
      },
      {
        id: 'path_science_1',
        userId,
        topic: 'Quantum Mechanics & Wave Mechanics',
        subject: 'Science',
        category: 'Science',
        level: 'Advanced',
        overview: 'Explore wave-particle duality, Schrödinger wave equation, state superposition, and quantum entanglement.',
        createdAt: Date.now() - 86400000,
        progressPercentage: 25,
        tags: ['Science', 'Physics', 'Quantum Mechanics', 'Wave Function'],
        modules: [
          {
            id: 'mod_s1',
            title: 'Wave-Particle Duality & Photoelectric Effect',
            summary: 'Planck’s constant, Einstein’s photon hypothesis, and de Broglie matter waves.',
            estimatedMinutes: 30,
            learningObjectives: ['Derive energy quantisation E = hf', 'Explain the double-slit interference pattern for electrons'],
            socraticSeedPrompt: 'Why could classical wave theory of light not explain the cutoff frequency in the Photoelectric Effect?',
            flashcardPrompts: ['State the de Broglie wavelength formula', 'What is the Compton Scattering Effect?'],
            completed: true,
            score: 100,
          },
          {
            id: 'mod_s2',
            title: 'The Schrödinger Equation & Potential Wells',
            summary: 'Time-independent wave equations, probability densities, and quantum tunneling.',
            estimatedMinutes: 40,
            learningObjectives: ['Solve the 1D infinite square well boundary conditions', 'Calculate quantum transmission coefficients'],
            socraticSeedPrompt: 'What determines the probability of a quantum particle tunneling through a finite potential barrier?',
            flashcardPrompts: ['State the Time-Independent Schrödinger Equation', 'What is the Born Rule?'],
            completed: false,
          },
        ],
      },
    ];

    setLocalItem(`paths_${userId}`, defaultPaths);
    return defaultPaths;
  },

  async saveLearningPath(path: LearningPath): Promise<void> {
    try {
      const pathRef = doc(db, 'courses', path.id);
      await setDoc(pathRef, path, { merge: true });
    } catch (err) {
      console.warn('Firestore save path error:', err);
    }
    const paths = getLocalItem<LearningPath[]>(`paths_${path.userId}`, []);
    const idx = paths.findIndex(p => p.id === path.id);
    if (idx >= 0) {
      paths[idx] = path;
    } else {
      paths.push(path);
    }
    setLocalItem(`paths_${path.userId}`, paths);
  },

  // --- QUIZ RESULTS ---
  async saveQuizResult(result: QuizResult): Promise<void> {
    try {
      const ref = doc(db, 'quizResults', result.id);
      await setDoc(ref, result);
    } catch (err) {
      console.warn('Firestore save quiz error:', err);
    }
    const history = getLocalItem<QuizResult[]>(`quiz_${result.userId}`, []);
    history.unshift(result);
    setLocalItem(`quiz_${result.userId}`, history.slice(0, 20));
  },

  async getQuizHistory(userId: string): Promise<QuizResult[]> {
    try {
      const q = query(collection(db, 'quizResults'), where('userId', '==', userId));
      const snap = await getDocs(q);
      const list: QuizResult[] = [];
      snap.forEach(d => list.push({ ...d.data(), id: d.id } as QuizResult));
      if (list.length > 0) return list;
    } catch (err) {
      console.warn('Firestore fetch quiz history error:', err);
    }
    return getLocalItem<QuizResult[]>(`quiz_${userId}`, []);
  },

  // --- SOCRATIC SESSIONS ---
  async saveSocraticSession(session: SocraticSession): Promise<void> {
    try {
      const ref = doc(db, 'socraticSessions', session.id);
      await setDoc(ref, session, { merge: true });
    } catch (err) {
      console.warn('Firestore save socratic session error:', err);
    }
    const sessions = getLocalItem<SocraticSession[]>(`socratic_${session.userId}`, []);
    const idx = sessions.findIndex(s => s.id === session.id);
    if (idx >= 0) {
      sessions[idx] = session;
    } else {
      sessions.unshift(session);
    }
    setLocalItem(`socratic_${session.userId}`, sessions.slice(0, 15));
  },

  async getSocraticSessions(userId: string): Promise<SocraticSession[]> {
    try {
      const q = query(collection(db, 'socraticSessions'), where('userId', '==', userId));
      const snap = await getDocs(q);
      const list: SocraticSession[] = [];
      snap.forEach(d => list.push({ ...d.data(), id: d.id } as SocraticSession));
      if (list.length > 0) return list;
    } catch (err) {
      console.warn('Firestore fetch socratic sessions error:', err);
    }
    return getLocalItem<SocraticSession[]>(`socratic_${userId}`, []);
  },

  // --- PERSONALIZED STUDY PLANS ---
  async getStudyPlans(userId: string): Promise<StudyPlan[]> {
    try {
      const q = query(collection(db, 'studyPlans'), where('userId', '==', userId));
      const snap = await getDocs(q);
      const list: StudyPlan[] = [];
      snap.forEach(d => list.push({ ...d.data(), id: d.id } as StudyPlan));
      if (list.length > 0) return list.sort((a, b) => b.createdAt - a.createdAt);
    } catch (err) {
      console.warn('Firestore fetch study plans error:', err);
    }
    
    const local = getLocalItem<StudyPlan[]>(`plans_${userId}`, []);
    // Filter out any legacy pre-seeded sample plans
    const userOnlyPlans = local.filter(p => !p.id.startsWith('plan_sample_'));
    if (userOnlyPlans.length !== local.length) {
      setLocalItem(`plans_${userId}`, userOnlyPlans);
    }
    return userOnlyPlans;
  },

  async saveStudyPlan(plan: StudyPlan): Promise<void> {
    try {
      const planRef = doc(db, 'studyPlans', plan.id);
      await setDoc(planRef, cleanForFirestore(plan), { merge: true });
    } catch (err) {
      console.warn('Firestore save study plan error:', err);
    }
    const plans = getLocalItem<StudyPlan[]>(`plans_${plan.userId}`, []);
    const idx = plans.findIndex(p => p.id === plan.id);
    if (idx >= 0) {
      plans[idx] = plan;
    } else {
      plans.unshift(plan);
    }
    setLocalItem(`plans_${plan.userId}`, plans);
  },

  async deleteStudyPlan(userId: string, planId: string): Promise<void> {
    try {
      const planRef = doc(db, 'studyPlans', planId);
      await deleteDoc(planRef);
    } catch (err) {
      console.warn('Firestore delete study plan error:', err);
    }
    const plans = getLocalItem<StudyPlan[]>(`plans_${userId}`, []);
    const filtered = plans.filter(p => p.id !== planId);
    setLocalItem(`plans_${userId}`, filtered);
  },

  async toggleStudyPlanTask(userId: string, planId: string, taskId: string): Promise<StudyPlan | null> {
    const plans = getLocalItem<StudyPlan[]>(`plans_${userId}`, []);
    const plan = plans.find(p => p.id === planId);
    if (!plan) return null;

    let totalTasks = 0;
    let completedTasks = 0;

    for (const day of plan.days) {
      let dayCompletedMins = 0;
      for (const task of day.tasks) {
        totalTasks++;
        if (task.id === taskId) {
          task.completed = !task.completed;
        }
        if (task.completed) {
          completedTasks++;
          dayCompletedMins += task.durationMinutes || 25;
        }
      }
      day.completedMinutes = dayCompletedMins;
    }

    plan.overallProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    plan.updatedAt = Date.now();

    await this.saveStudyPlan(plan);
    return plan;
  },

  // --- SIMULATED EXAMS ---
  async getSimulatedExams(userId: string): Promise<SimulatedExam[]> {
    try {
      const q = query(collection(db, 'simulatedExams'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      const exams: SimulatedExam[] = [];
      querySnapshot.forEach((d) => {
        exams.push({ ...d.data(), id: d.id } as SimulatedExam);
      });
      if (exams.length > 0) {
        exams.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setLocalItem(`sim_exams_${userId}`, exams);
        return exams;
      }
    } catch (err) {
      console.warn('Firestore fetch simulated exams error:', err);
    }
    return getLocalItem<SimulatedExam[]>(`sim_exams_${userId}`, []);
  },

  async saveSimulatedExam(exam: SimulatedExam): Promise<void> {
    try {
      const examRef = doc(db, 'simulatedExams', exam.id);
      await setDoc(examRef, cleanForFirestore(exam), { merge: true });
    } catch (err) {
      console.warn('Firestore save simulated exam error:', err);
    }
    const exams = getLocalItem<SimulatedExam[]>(`sim_exams_${exam.userId}`, []);
    const idx = exams.findIndex(e => e.id === exam.id);
    if (idx >= 0) {
      exams[idx] = exam;
    } else {
      exams.unshift(exam);
    }
    setLocalItem(`sim_exams_${exam.userId}`, exams);
  },

  async deleteSimulatedExam(userId: string, examId: string): Promise<void> {
    try {
      const examRef = doc(db, 'simulatedExams', examId);
      await deleteDoc(examRef);
    } catch (err) {
      console.warn('Firestore delete simulated exam error:', err);
    }
    const exams = getLocalItem<SimulatedExam[]>(`sim_exams_${userId}`, []);
    const filtered = exams.filter(e => e.id !== examId);
    setLocalItem(`sim_exams_${userId}`, filtered);
  },

  // --- EXAM SUBMISSION RESULTS ---
  async getExamSubmissionResults(userId: string): Promise<ExamSubmissionResult[]> {
    try {
      const q = query(collection(db, 'examResults'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      const results: ExamSubmissionResult[] = [];
      querySnapshot.forEach((d) => {
        results.push({ ...d.data(), id: d.id } as ExamSubmissionResult);
      });
      if (results.length > 0) {
        results.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
        setLocalItem(`exam_results_${userId}`, results);
        return results;
      }
    } catch (err) {
      console.warn('Firestore fetch exam results error:', err);
    }
    return getLocalItem<ExamSubmissionResult[]>(`exam_results_${userId}`, []);
  },

  async saveExamSubmissionResult(result: ExamSubmissionResult): Promise<void> {
    try {
      const resultRef = doc(db, 'examResults', result.id);
      await setDoc(resultRef, cleanForFirestore(result), { merge: true });
    } catch (err) {
      console.warn('Firestore save exam result error:', err);
    }
    const results = getLocalItem<ExamSubmissionResult[]>(`exam_results_${result.userId}`, []);
    const idx = results.findIndex(r => r.id === result.id);
    if (idx >= 0) {
      results[idx] = result;
    } else {
      results.unshift(result);
    }
    setLocalItem(`exam_results_${result.userId}`, results);
  },

  async deleteExamSubmissionResult(userId: string, resultId: string): Promise<void> {
    try {
      const resultRef = doc(db, 'examResults', resultId);
      await deleteDoc(resultRef);
    } catch (err) {
      console.warn('Firestore delete exam result error:', err);
    }
    const results = getLocalItem<ExamSubmissionResult[]>(`exam_results_${userId}`, []);
    const filtered = results.filter(r => r.id !== resultId);
    setLocalItem(`exam_results_${userId}`, filtered);
  },

  // --- PRACTICE GENERATOR STATS & ATTEMPTS ---
  async getPracticeAttempts(userId: string): Promise<PracticeAttemptRecord[]> {
    try {
      const q = query(collection(db, 'practiceAttempts'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      const attempts: PracticeAttemptRecord[] = [];
      querySnapshot.forEach((d) => {
        attempts.push({ ...d.data(), id: d.id } as PracticeAttemptRecord);
      });
      if (attempts.length > 0) {
        attempts.sort((a, b) => new Date(b.attemptedAt).getTime() - new Date(a.attemptedAt).getTime());
        setLocalItem(`practice_attempts_${userId}`, attempts);
        return attempts;
      }
    } catch (err) {
      console.warn('Firestore fetch practice attempts error:', err);
    }
    return getLocalItem<PracticeAttemptRecord[]>(`practice_attempts_${userId}`, []);
  },

  async savePracticeAttempt(userId: string, attempt: PracticeAttemptRecord): Promise<void> {
    try {
      const attemptRef = doc(db, 'practiceAttempts', attempt.id);
      await setDoc(attemptRef, cleanForFirestore({ ...attempt, userId }), { merge: true });
    } catch (err) {
      console.warn('Firestore save practice attempt error:', err);
    }
    const attempts = getLocalItem<PracticeAttemptRecord[]>(`practice_attempts_${userId}`, []);
    attempts.unshift(attempt);
    // Keep max 50 in local cache for speed
    setLocalItem(`practice_attempts_${userId}`, attempts.slice(0, 50));
  },

  async getPracticeSessionSummaries(userId: string): Promise<PracticeSessionSummary[]> {
    return getLocalItem<PracticeSessionSummary[]>(`practice_sessions_${userId}`, []);
  },

  async savePracticeSessionSummary(userId: string, summary: PracticeSessionSummary): Promise<void> {
    const sessions = getLocalItem<PracticeSessionSummary[]>(`practice_sessions_${userId}`, []);
    sessions.unshift(summary);
    setLocalItem(`practice_sessions_${userId}`, sessions.slice(0, 30));
  },

  // --- CLASS & TOPIC WEAKNESS DIAGNOSTICS ---
  async getSavedClassDiagnostic(cohortId: string): Promise<ClassWeaknessDiagnostic | null> {
    try {
      const ref = doc(db, 'classDiagnostics', cohortId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return snap.data() as ClassWeaknessDiagnostic;
      }
    } catch (err) {
      console.warn('Firestore fetch class diagnostic error:', err);
    }
    return getLocalItem<ClassWeaknessDiagnostic | null>(`class_diag_${cohortId}`, null);
  },

  async saveClassDiagnostic(diagnostic: ClassWeaknessDiagnostic): Promise<void> {
    try {
      const ref = doc(db, 'classDiagnostics', diagnostic.cohortId);
      await setDoc(ref, cleanForFirestore(diagnostic), { merge: true });
    } catch (err) {
      console.warn('Firestore save class diagnostic error:', err);
    }
    setLocalItem(`class_diag_${diagnostic.cohortId}`, diagnostic);
  }
};

