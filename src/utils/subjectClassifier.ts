import { Flashcard, LearningPath } from '../types';

export type SubjectCategory = 
  | 'All'
  | 'Mathematics'
  | 'Science'
  | 'History'
  | 'Computer Science'
  | 'Cognitive Science'
  | 'Economics & Business'
  | 'Languages & Arts'
  | 'General';

export interface SubjectMeta {
  id: SubjectCategory;
  name: string;
  shortName: string;
  icon: string; // Emoji / symbol for light rendering
  accentColor: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  description: string;
}

export const SUBJECT_METADATA: Record<SubjectCategory, SubjectMeta> = {
  All: {
    id: 'All',
    name: 'All Subjects',
    shortName: 'All',
    icon: '✨',
    accentColor: 'from-cyan-500 to-blue-500',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/30',
    textColor: 'text-cyan-300',
    description: 'All roadmaps, modules, and active recall decks across every discipline.',
  },
  Mathematics: {
    id: 'Mathematics',
    name: 'Mathematics',
    shortName: 'Math',
    icon: '📐',
    accentColor: 'from-amber-500 to-orange-500',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
    textColor: 'text-amber-300',
    description: 'Calculus, Linear Algebra, Statistics, Geometry, Discrete Math, & Number Theory.',
  },
  Science: {
    id: 'Science',
    name: 'Science & Physics',
    shortName: 'Science',
    icon: '🔬',
    accentColor: 'from-emerald-500 to-teal-500',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
    textColor: 'text-emerald-300',
    description: 'Quantum Mechanics, Organic Chemistry, Cellular Biology, Astrophysics, & Genetics.',
  },
  History: {
    id: 'History',
    name: 'History & Humanities',
    shortName: 'History',
    icon: '🏛️',
    accentColor: 'from-rose-500 to-amber-600',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
    textColor: 'text-rose-300',
    description: 'World Civilizations, European & Global History, Philosophy, & Classical Antiquity.',
  },
  'Computer Science': {
    id: 'Computer Science',
    name: 'Computer Science & AI',
    shortName: 'Tech & AI',
    icon: '💻',
    accentColor: 'from-blue-500 to-indigo-500',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    textColor: 'text-blue-300',
    description: 'Algorithms, Data Structures, Machine Learning, Systems Architecture, & Languages.',
  },
  'Cognitive Science': {
    id: 'Cognitive Science',
    name: 'Cognitive & Mind',
    shortName: 'Cognitive',
    icon: '🧠',
    accentColor: 'from-purple-500 to-pink-500',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
    textColor: 'text-purple-300',
    description: 'Neuroscience, Memory Consolidation, Socratic Dialectic, & Psychological Models.',
  },
  'Economics & Business': {
    id: 'Economics & Business',
    name: 'Economics & Finance',
    shortName: 'Economics',
    icon: '📈',
    accentColor: 'from-emerald-500 to-lime-500',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
    textColor: 'text-emerald-300',
    description: 'Microeconomics, Quantitative Finance, Game Theory, & Market Mechanics.',
  },
  'Languages & Arts': {
    id: 'Languages & Arts',
    name: 'Languages & Arts',
    shortName: 'Languages',
    icon: '🎨',
    accentColor: 'from-fuchsia-500 to-pink-500',
    bgColor: 'bg-fuchsia-500/10',
    borderColor: 'border-fuchsia-500/30',
    textColor: 'text-fuchsia-300',
    description: 'Linguistics, Literature, Creative Writing, Foreign Languages, & Art History.',
  },
  General: {
    id: 'General',
    name: 'General & Interdisciplinary',
    shortName: 'General',
    icon: '📚',
    accentColor: 'from-slate-500 to-slate-400',
    bgColor: 'bg-slate-500/10',
    borderColor: 'border-slate-500/30',
    textColor: 'text-slate-300',
    description: 'Interdisciplinary concepts, general skills, and unstructured inquiries.',
  },
};

export const SUBJECT_PRESETS: SubjectCategory[] = [
  'All',
  'Mathematics',
  'Science',
  'History',
  'Computer Science',
  'Cognitive Science',
  'Economics & Business',
  'Languages & Arts',
];

/**
 * Intelligent topic / keyword matcher to automatically categorize any
 * learning path, flashcard, or topic into a standardized academic subject.
 */
export function classifySubject(item: {
  topic?: string;
  subject?: string;
  category?: string;
  tags?: string[];
  front?: string;
  back?: string;
  title?: string;
}): SubjectCategory {
  // If explicit subject matches
  if (item.subject && Object.keys(SUBJECT_METADATA).includes(item.subject)) {
    return item.subject as SubjectCategory;
  }
  if (item.category && Object.keys(SUBJECT_METADATA).includes(item.category)) {
    return item.category as SubjectCategory;
  }

  const combinedText = [
    item.topic || '',
    item.subject || '',
    item.category || '',
    item.title || '',
    ...(item.tags || []),
    (item.front || '').slice(0, 100),
    (item.back || '').slice(0, 100),
  ]
    .join(' ')
    .toLowerCase();

  // 1. Mathematics
  if (
    /\b(math|mathematics|algebra|calculus|geometry|trigonometry|statistics|probability|matrix|matrices|differential|derivative|integral|eigenvalue|linear algebra|discrete math|number theory|quadratic|arithmetic|topology|combinatorics|vector space)\b/i.test(
      combinedText
    )
  ) {
    return 'Mathematics';
  }

  // 2. History & Humanities
  if (
    /\b(history|historical|revolution|world war|ancient|rome|roman|greece|greek|civilization|medieval|renaissance|cold war|civil war|empire|dynasty|philosophy|enlightenment|antiquity|archaeology|historian|treaty|century bc|century ad)\b/i.test(
      combinedText
    )
  ) {
    return 'History';
  }

  // 3. Computer Science & AI
  if (
    /\b(computer science|programming|software|coding|python|javascript|typescript|c\+\+|rust|java|algorithm|data structure|machine learning|deep learning|neural network|artificial intelligence|binary search|sorting|graph theory|distributed systems|database|sql|frontend|backend|api|compiler|git|docker|cybersecurity|crypto|blockchain|asynchronous)\b/i.test(
      combinedText
    )
  ) {
    return 'Computer Science';
  }

  // 4. Science & Physics & Biology
  if (
    /\b(science|physics|quantum|quantum mechanics|chemistry|organic chemistry|biology|cellular|genetics|crispr|astronomy|astrophysics|thermodynamics|optics|relativity|electromagnetism|molecular|evolution|ecology|particle|gravity|mechanics|photosynthesis|dna|rna|chemical|einstein|bohr)\b/i.test(
      combinedText
    )
  ) {
    return 'Science';
  }

  // 5. Cognitive Science & Psychology
  if (
    /\b(cognitive|cognitive science|psychology|neuroscience|socratic|socratic method|active recall|spaced repetition|supermemo|sm-2|memory|retrieval|brain|learning science|behavioral|mental model|dialectic|elenchus|metacognition|perception|synapse)\b/i.test(
      combinedText
    )
  ) {
    return 'Cognitive Science';
  }

  // 6. Economics & Business
  if (
    /\b(economics|microeconomics|macroeconomics|finance|financial|stock|market|accounting|investment|gdp|inflation|monetary|banking|business|entrepreneurship|strategy|trade|game theory)\b/i.test(
      combinedText
    )
  ) {
    return 'Economics & Business';
  }

  // 7. Languages & Arts
  if (
    /\b(language|linguistics|grammar|literature|poetry|writing|french|spanish|german|japanese|latin|art history|music theory|design|rhetoric|composition)\b/i.test(
      combinedText
    )
  ) {
    return 'Languages & Arts';
  }

  return 'General';
}

/**
 * Filter learning paths by chosen subject
 */
export function filterPathsBySubject(paths: LearningPath[], subject: SubjectCategory): LearningPath[] {
  if (subject === 'All') return paths;
  return paths.filter((p) => classifySubject(p) === subject);
}

/**
 * Filter flashcards by chosen subject
 */
export function filterCardsBySubject(cards: Flashcard[], subject: SubjectCategory): Flashcard[] {
  if (subject === 'All') return cards;
  return cards.filter((c) => classifySubject(c) === subject);
}

/**
 * Get distribution metrics across subjects
 */
export function getSubjectMetrics(paths: LearningPath[], cards: Flashcard[]) {
  const todayStr = new Date().toISOString().split('T')[0];
  const metrics: Record<
    SubjectCategory,
    { pathsCount: number; cardsCount: number; dueCardsCount: number }
  > = {
    All: { pathsCount: paths.length, cardsCount: cards.length, dueCardsCount: cards.filter(c => !c.dueDate || c.dueDate <= todayStr).length },
    Mathematics: { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    Science: { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    History: { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    'Computer Science': { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    'Cognitive Science': { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    'Economics & Business': { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    'Languages & Arts': { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
    General: { pathsCount: 0, cardsCount: 0, dueCardsCount: 0 },
  };

  paths.forEach((p) => {
    const cat = classifySubject(p);
    if (metrics[cat]) {
      metrics[cat].pathsCount += 1;
    }
  });

  cards.forEach((c) => {
    const cat = classifySubject(c);
    const isDue = !c.dueDate || c.dueDate <= todayStr;
    if (metrics[cat]) {
      metrics[cat].cardsCount += 1;
      if (isDue) {
        metrics[cat].dueCardsCount += 1;
      }
    }
  });

  return metrics;
}
