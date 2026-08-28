import { 
  ClassCohort, 
  ClassWeaknessDiagnostic, 
  TopicWeaknessItem, 
  StudentAtRiskRecord,
  QuizResult,
  ExamSubmissionResult,
  Flashcard,
  PracticeAttemptRecord
} from '../types';

export const PRESET_COHORTS: ClassCohort[] = [
  {
    id: 'cohort_physics_c',
    name: 'AP Physics C: Mechanics & E&M (Period 3)',
    subject: 'Physics',
    gradeLevel: 'Grade 11 - 12 AP',
    studentCount: 28,
    averageAccuracy: 64,
    assessmentsCompleted: 142,
    atRiskCount: 6,
    topWeakness: 'Faraday Induction & Lenz’s Law Vector Directions',
    icon: '⚡'
  },
  {
    id: 'cohort_calc_linear',
    name: 'Honors Calculus & Linear Algebra (Section A)',
    subject: 'Mathematics',
    gradeLevel: 'Undergraduate / AP BC',
    studentCount: 32,
    averageAccuracy: 71,
    assessmentsCompleted: 186,
    atRiskCount: 4,
    topWeakness: 'Eigenvalue Diagonalization & Nullspace Geometry',
    icon: '📐'
  },
  {
    id: 'cohort_cs_dsa',
    name: 'CS 201: Data Structures & Algorithms',
    subject: 'Computer Science',
    gradeLevel: 'College Level',
    studentCount: 45,
    averageAccuracy: 58,
    assessmentsCompleted: 230,
    atRiskCount: 9,
    topWeakness: 'Dynamic Programming Subproblem Recurrences',
    icon: '💻'
  },
  {
    id: 'cohort_organic_chem',
    name: 'Organic Chemistry II: Reaction Mechanisms',
    subject: 'Chemistry',
    gradeLevel: 'Pre-Med / STEM',
    studentCount: 26,
    averageAccuracy: 62,
    assessmentsCompleted: 118,
    atRiskCount: 5,
    topWeakness: 'Stereospecific SN1 vs SN2 Inversion & Carbocation Rearrangements',
    icon: '🧪'
  },
  {
    id: 'cohort_my_telemetry',
    name: 'Live Scholar Assessment Telemetry (Real-Time)',
    subject: 'All Subjects',
    gradeLevel: 'Personalized Matrix',
    studentCount: 1,
    averageAccuracy: null,
    assessmentsCompleted: 0,
    isCompleted: false,
    atRiskCount: 0,
    topWeakness: 'Awaiting Completed Assessments',
    icon: '🎯'
  }
];

export const PRESET_DIAGNOSTICS: Record<string, ClassWeaknessDiagnostic> = {
  cohort_physics_c: {
    cohortId: 'cohort_physics_c',
    cohortName: 'AP Physics C: Mechanics & E&M (Period 3)',
    subject: 'Physics',
    overallMasteryRate: 64,
    totalAssessed: 28,
    criticalWeaknessCount: 3,
    aiExecutiveSummary: 'The class shows strong proficiency in 1D kinematics and Newton’s laws (88% mastery), but demonstrates a severe conceptual breakdown in electromagnetic flux differentiation and rotational inertia calculus. 64% of students consistently fail to apply the right-hand rule for Lenz’s law induced current directions.',
    pedagogicalActionPlan: [
      'Conduct a 15-minute tactile right-hand rule workshop focusing on motional EMF vectors (v × B).',
      'Assign 5 targeted adaptive practice questions on non-uniform mass rotational integration (I = ∫ r² dm).',
      'Deploy Socratic AI tutoring seeds addressing why induced flux always opposes the *change* in flux, not the flux itself.'
    ],
    suggestedLessonPlanFocus: 'Focus on Lenz’s Law opposition dynamics and rolling without slipping boundary constraints before next week’s mock exam.',
    lastAnalyzedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    topicWeaknesses: [
      {
        id: 'tw_phys_1',
        topic: 'Electromagnetic Induction & Faraday’s Law',
        subconcept: 'Lenz’s Law & Induced EMF Direction',
        subject: 'Physics',
        errorRate: 64,
        averageScore: 42,
        studentsStrugglingCount: 18,
        totalStudentsTested: 28,
        severity: 'critical',
        bloomsLevel: 'Application',
        primaryMisconception: 'Students confuse the direction of the external magnetic field with the direction of the *change* in magnetic flux (ΔΦ/Δt).',
        distractorPattern: '72% selected the distractor predicting induced current creates a field in the same direction as the increasing external field.',
        suggestedRemediation: 'Provide visual step-by-step vector flux subtraction drills and Socratic inquiry on energy conservation in inductive loops.',
        socraticPrompt: 'Why would conservation of energy be violated if Lenz’s law reinforced the change in magnetic flux instead of opposing it?',
        practiceTopic: 'Faraday’s Law & Lenz’s Law',
        historicalTrend: 'declining',
        sampleQuestionSnippet: 'A square loop enters a uniform magnetic field pointing into the page. What is the direction of induced current?'
      },
      {
        id: 'tw_phys_2',
        topic: 'Rotational Dynamics & Torque',
        subconcept: 'Rolling Without Slipping & Static Friction Vector',
        subject: 'Physics',
        errorRate: 54,
        averageScore: 49,
        studentsStrugglingCount: 15,
        totalStudentsTested: 28,
        severity: 'critical',
        bloomsLevel: 'Analysis',
        primaryMisconception: 'Students assume static friction always points opposite to the linear velocity, ignoring angular torque requirements.',
        distractorPattern: 'Over 60% treated static friction on accelerating rolling spheres as energy-dissipating kinetic friction.',
        suggestedRemediation: 'Derive torque balance α = a/R and show how static friction does zero net work on pure rolling contact points.',
        socraticPrompt: 'If static friction does zero work on a wheel rolling without slipping, where does the rotational kinetic energy come from?',
        practiceTopic: 'Rotational Dynamics & Rolling Motion',
        historicalTrend: 'stagnant',
        sampleQuestionSnippet: 'A solid sphere rolls down a rough ramp. Does static friction point up or down the ramp during acceleration?'
      },
      {
        id: 'tw_phys_3',
        topic: 'RL & RC Circuit Transients',
        subconcept: 'Inductor Voltage Step Responses at t=0+ vs t→∞',
        subject: 'Physics',
        errorRate: 46,
        averageScore: 56,
        studentsStrugglingCount: 13,
        totalStudentsTested: 28,
        severity: 'critical',
        bloomsLevel: 'Conceptual',
        primaryMisconception: 'Treating an uncharged inductor as a short circuit immediately after switch closure instead of an open circuit (infinite impedance).',
        distractorPattern: 'Distractor assuming I(0+) = V/R was chosen by 48% of struggling students.',
        suggestedRemediation: 'Use water-inertia analogies (flywheels) to illustrate why current cannot change discontinuously through an inductor.',
        socraticPrompt: 'Why does an infinite voltage spike occur if you attempt to instantaneously interrupt current through an inductor?',
        practiceTopic: 'RL Circuits & Inductive Reactance',
        historicalTrend: 'improving',
        sampleQuestionSnippet: 'At t = 0 immediately after closing the switch, what is the current passing through an ideal inductor in series with resistor R?'
      },
      {
        id: 'tw_phys_4',
        topic: 'Universal Gravitation & Orbits',
        subconcept: 'Orbital Energy Transitions & Elliptical Speeds',
        subject: 'Physics',
        errorRate: 28,
        averageScore: 74,
        studentsStrugglingCount: 8,
        totalStudentsTested: 28,
        severity: 'moderate',
        bloomsLevel: 'Application',
        primaryMisconception: 'Assuming total mechanical energy increases when an orbit shrinks under atmospheric drag (forgetting negative potential energy changes).',
        distractorPattern: 'Students frequently swap kinetic energy increase with total mechanical energy loss.',
        suggestedRemediation: 'Graph total energy E = -GmM/(2r) versus kinetic energy K = +GmM/(2r).',
        socraticPrompt: 'Why does a satellite speed up as orbital decay drags it closer to Earth, despite total mechanical energy decreasing?',
        practiceTopic: 'Orbital Mechanics & Kepler’s Laws',
        historicalTrend: 'improving'
      },
      {
        id: 'tw_phys_5',
        topic: 'Work, Energy & Conservative Forces',
        subconcept: 'Potential Energy Gradient Derivations (F = -dU/dx)',
        subject: 'Physics',
        errorRate: 14,
        averageScore: 88,
        studentsStrugglingCount: 4,
        totalStudentsTested: 28,
        severity: 'mild',
        bloomsLevel: 'Recall',
        primaryMisconception: 'Minor sign errors when integrating work from potential energy curves.',
        distractorPattern: 'Occasional sign flip on conservative work integral W = -ΔU.',
        suggestedRemediation: 'Quick active recall card review on derivative sign conventions.',
        socraticPrompt: 'How does the negative sign in F = -dU/dx guarantee that systems naturally accelerate toward local potential energy minima?',
        practiceTopic: 'Work-Energy Theorem & Conservative Forces',
        historicalTrend: 'improving'
      }
    ],
    students: [
      {
        id: 'stud_1',
        name: 'Alex Rivera',
        avatar: 'AR',
        email: 'alex.rivera@school.edu',
        accuracy: 46,
        overallScore: 48,
        criticalWeakTopics: ['Faraday’s Induction', 'Rolling Without Slipping', 'RL Transients'],
        strongTopics: ['1D Kinematics', 'Newton’s 2nd Law'],
        practiceQuestionsAttempted: 18,
        status: 'Critical Support',
        lastAssessed: '2 hours ago',
        interventionRecommended: 'Assign 1-on-1 Socratic session on Lenz’s Law and 10 targeted practice drill questions.',
        studyTimeMinutes: 45
      },
      {
        id: 'stud_2',
        name: 'Chloe Bennett',
        avatar: 'CB',
        email: 'chloe.b@school.edu',
        accuracy: 52,
        overallScore: 54,
        criticalWeakTopics: ['Faraday’s Induction', 'RL Transients'],
        strongTopics: ['Work-Energy Theorem', 'Momentum Conservation'],
        practiceQuestionsAttempted: 24,
        status: 'Critical Support',
        lastAssessed: '5 hours ago',
        interventionRecommended: 'Review inductor step responses and magnetic flux calculus.',
        studyTimeMinutes: 60
      },
      {
        id: 'stud_3',
        name: 'Marcus Vance',
        avatar: 'MV',
        email: 'marcus.v@school.edu',
        accuracy: 58,
        overallScore: 61,
        criticalWeakTopics: ['Rolling Without Slipping', 'Torque Cross Products'],
        strongTopics: ['Gravitation', 'Energy Gradients'],
        practiceQuestionsAttempted: 32,
        status: 'Needs Review',
        lastAssessed: '1 day ago',
        interventionRecommended: 'Practice static friction torque problems with inclined planes.',
        studyTimeMinutes: 90
      },
      {
        id: 'stud_4',
        name: 'Sophia Patel',
        avatar: 'SP',
        email: 'sophia.p@school.edu',
        accuracy: 78,
        overallScore: 82,
        criticalWeakTopics: ['Inductor Impedance'],
        strongTopics: ['Faraday’s Law', 'Kinematics', 'Orbital Mechanics'],
        practiceQuestionsAttempted: 54,
        status: 'On Track',
        lastAssessed: 'Yesterday',
        interventionRecommended: 'Advance to Level 4 Adaptive Arena questions on LC oscillator harmonics.',
        studyTimeMinutes: 140
      },
      {
        id: 'stud_5',
        name: 'David Kim',
        avatar: 'DK',
        email: 'david.k@school.edu',
        accuracy: 94,
        overallScore: 96,
        criticalWeakTopics: [],
        strongTopics: ['All Physics C Topics', 'Electromagnetism', 'Rotational Inertia'],
        practiceQuestionsAttempted: 76,
        status: 'Excelling',
        lastAssessed: '3 hours ago',
        interventionRecommended: 'Peer tutor / challenge with PhD-level relativistic electrodynamics scenarios.',
        studyTimeMinutes: 210
      }
    ]
  },

  cohort_calc_linear: {
    cohortId: 'cohort_calc_linear',
    cohortName: 'Honors Calculus & Linear Algebra (Section A)',
    subject: 'Mathematics',
    overallMasteryRate: 71,
    totalAssessed: 32,
    criticalWeaknessCount: 2,
    aiExecutiveSummary: 'Students demonstrate high proficiency in standard matrix row reduction and single-variable derivative chains (89%), but exhibit significant conceptual gaps in geometric interpretations of eigenvalues, basis transformation coordinate shifts, and delta-epsilon limit rigor.',
    pedagogicalActionPlan: [
      'Visual demonstration using interactive coordinate grids showing eigenvector axes remaining invariant under linear transformations.',
      'Targeted practice questions on characteristic polynomial factorizations and geometric vs algebraic multiplicity.',
      'Socratic dialogue session clarifying why det(A - λI) = 0 is required for non-trivial nullspace vectors.'
    ],
    suggestedLessonPlanFocus: 'Reinforce spectral decomposition and geometric meaning of eigenspaces before moving into Singular Value Decomposition (SVD).',
    lastAnalyzedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    topicWeaknesses: [
      {
        id: 'tw_math_1',
        topic: 'Linear Algebra & Matrix Transformations',
        subconcept: 'Eigenvalues, Eigenvectors & Diagonalization',
        subject: 'Mathematics',
        errorRate: 58,
        averageScore: 46,
        studentsStrugglingCount: 19,
        totalStudentsTested: 32,
        severity: 'critical',
        bloomsLevel: 'Application',
        primaryMisconception: 'Believing that every square matrix is diagonalizable and confusing algebraic multiplicity with geometric multiplicity (eigenspace dimension).',
        distractorPattern: '65% assumed a matrix with repeated eigenvalues always forms a full set of linearly independent eigenvectors.',
        suggestedRemediation: 'Provide counter-examples like shear matrices [[1, 1], [0, 1]] to show defective matrices.',
        socraticPrompt: 'Why does a 2x2 shear matrix fail to have two linearly independent eigenvectors?',
        practiceTopic: 'Eigenvalues & Diagonalization',
        historicalTrend: 'stagnant',
        sampleQuestionSnippet: 'Under what exact condition is an n x n matrix A guaranteed to be diagonalizable?'
      },
      {
        id: 'tw_math_2',
        topic: 'Real Analysis & Calculus Rigor',
        subconcept: 'Epsilon-Delta Continuity & Limit Proofs',
        subject: 'Mathematics',
        errorRate: 48,
        averageScore: 54,
        studentsStrugglingCount: 15,
        totalStudentsTested: 32,
        severity: 'critical',
        bloomsLevel: 'Analysis',
        primaryMisconception: 'Choosing delta dependent on x rather than strictly dependent on epsilon and the fixed point x0.',
        distractorPattern: 'Students frequently define δ = ε/|x| without bounding |x - x0| first.',
        suggestedRemediation: 'Walk through the 2-step bounding strategy for non-linear polynomials.',
        socraticPrompt: 'Why is it a logical error in a limit proof for delta to depend on the variable x itself?',
        practiceTopic: 'Epsilon-Delta Limit Definitions',
        historicalTrend: 'declining'
      },
      {
        id: 'tw_math_3',
        topic: 'Multivariable Calculus',
        subconcept: 'Lagrange Multipliers & Constrained Extrema',
        subject: 'Mathematics',
        errorRate: 34,
        averageScore: 68,
        studentsStrugglingCount: 11,
        totalStudentsTested: 32,
        severity: 'moderate',
        bloomsLevel: 'Application',
        primaryMisconception: 'Forgetting to test boundary endpoints and singular constraint gradient points (where ∇g = 0).',
        distractorPattern: 'Overlooking critical points where constraint curve gradients vanish.',
        suggestedRemediation: 'Illustrate geometric tangency between level curves of f and constraint g = k.',
        socraticPrompt: 'Why must the gradient of the objective function be parallel to the gradient of the constraint at a local maximum?',
        practiceTopic: 'Lagrange Multipliers & Optimization',
        historicalTrend: 'improving'
      },
      {
        id: 'tw_math_4',
        topic: 'Vector Spaces & Subspaces',
        subconcept: 'Rank-Nullity Theorem & Orthogonal Complements',
        subject: 'Mathematics',
        errorRate: 18,
        averageScore: 84,
        studentsStrugglingCount: 6,
        totalStudentsTested: 32,
        severity: 'mild',
        bloomsLevel: 'Conceptual',
        primaryMisconception: 'Confusing dimensions of the Row Space with the Column Space (though both equal rank).',
        distractorPattern: 'Minor dimension arithmetic errors in fundamental theorem of linear algebra.',
        suggestedRemediation: 'Reinforce Dim(Col A) + Dim(Nul A) = n through active recall drills.',
        socraticPrompt: 'How does the Rank-Nullity Theorem guarantee that a linear map from R⁵ to R³ must have a non-trivial kernel?',
        practiceTopic: 'Rank-Nullity & Fundamental Subspaces',
        historicalTrend: 'improving'
      }
    ],
    students: [
      {
        id: 'stud_m1',
        name: 'Jordan Lee',
        avatar: 'JL',
        email: 'jordan.l@math.edu',
        accuracy: 48,
        overallScore: 50,
        criticalWeakTopics: ['Eigenvalue Multiplicity', 'Epsilon-Delta Proofs'],
        strongTopics: ['Row Operations', 'Partial Derivatives'],
        practiceQuestionsAttempted: 22,
        status: 'Critical Support',
        lastAssessed: '4 hours ago',
        interventionRecommended: 'Targeted drill on defective matrices and epsilon-delta bounding.',
        studyTimeMinutes: 50
      },
      {
        id: 'stud_m2',
        name: 'Elena Rostova',
        avatar: 'ER',
        email: 'elena.r@math.edu',
        accuracy: 62,
        overallScore: 66,
        criticalWeakTopics: ['Lagrange Multipliers Boundary Cases'],
        strongTopics: ['Vector Projections', 'Eigenvalues'],
        practiceQuestionsAttempted: 35,
        status: 'Needs Review',
        lastAssessed: '1 day ago',
        interventionRecommended: 'Practice multivariable constrained optimization problems.',
        studyTimeMinutes: 85
      },
      {
        id: 'stud_m3',
        name: 'Ethan Zhang',
        avatar: 'EZ',
        email: 'ethan.z@math.edu',
        accuracy: 91,
        overallScore: 94,
        criticalWeakTopics: [],
        strongTopics: ['Linear Transformations', 'Spectral Theorem', 'Calculus Rigor'],
        practiceQuestionsAttempted: 68,
        status: 'Excelling',
        lastAssessed: '6 hours ago',
        interventionRecommended: 'Advance to Jordan Canonical Form & Singular Value Decomposition.',
        studyTimeMinutes: 180
      }
    ]
  },

  cohort_cs_dsa: {
    cohortId: 'cohort_cs_dsa',
    cohortName: 'CS 201: Data Structures & Algorithms',
    subject: 'Computer Science',
    overallMasteryRate: 58,
    totalAssessed: 45,
    criticalWeaknessCount: 3,
    aiExecutiveSummary: 'Students have solid grasp of array/hash table mechanics (92%), but 62% struggle to identify overlapping subproblem recurrences in Dynamic Programming, confuse amortized time complexity bounds, and err when rebalancing Red-Black and AVL Trees.',
    pedagogicalActionPlan: [
      'Step-by-step state transition table breakdown (DAG formulation) for 2D DP knapsack & string alignment.',
      'Interactive visual tree rotation exercises for LL, RR, LR, and RL imbalance states.',
      'Socratic walkthrough on aggregate vs potential method in amortized complexity analysis.'
    ],
    suggestedLessonPlanFocus: 'Focus on recursive memoization state definitions and tree rotation invariants before technical interview rounds.',
    lastAnalyzedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    topicWeaknesses: [
      {
        id: 'tw_cs_1',
        topic: 'Dynamic Programming & Recurrences',
        subconcept: 'Optimal Substructure & 2D Memoization Formulation',
        subject: 'Computer Science',
        errorRate: 68,
        averageScore: 38,
        studentsStrugglingCount: 31,
        totalStudentsTested: 45,
        severity: 'critical',
        bloomsLevel: 'Synthesis',
        primaryMisconception: 'Attempting to solve Longest Common Subsequence or Edit Distance with greedy choices rather than evaluating both branch transitions.',
        distractorPattern: '74% selected a greedy local optimal heuristic that fails on edge cases.',
        suggestedRemediation: 'Practice writing the exact mathematical recurrence relation before touching code.',
        socraticPrompt: 'Why does a greedy choice fail for 0/1 Knapsack while succeeding for Fractional Knapsack?',
        practiceTopic: 'Dynamic Programming & Memoization',
        historicalTrend: 'stagnant',
        sampleQuestionSnippet: 'Given dp[i][j] representing edit distance between str1[0..i] and str2[0..j], what is the transition when str1[i] != str2[j]?'
      },
      {
        id: 'tw_cs_2',
        topic: 'Self-Balancing Trees & Graphs',
        subconcept: 'Red-Black Tree Invariants & Double Rotations',
        subject: 'Computer Science',
        errorRate: 54,
        averageScore: 50,
        studentsStrugglingCount: 24,
        totalStudentsTested: 45,
        severity: 'critical',
        bloomsLevel: 'Application',
        primaryMisconception: 'Confusing color recoloring rules with when a structural tree rotation is strictly mandated.',
        distractorPattern: 'Applying single rotation instead of left-right double rotation on zig-zag node insertions.',
        suggestedRemediation: 'Interactive rotation step diagramming with strict check of Black Height invariant.',
        socraticPrompt: 'What happens to the black-height property of a Red-Black tree during a color flip versus a tree rotation?',
        practiceTopic: 'Red-Black Trees & AVL Balance',
        historicalTrend: 'declining'
      },
      {
        id: 'tw_cs_3',
        topic: 'Algorithm Analysis & Complexity',
        subconcept: 'Amortized Complexity & Potential Method (Φ)',
        subject: 'Computer Science',
        errorRate: 44,
        averageScore: 58,
        studentsStrugglingCount: 20,
        totalStudentsTested: 45,
        severity: 'critical',
        bloomsLevel: 'Analysis',
        primaryMisconception: 'Confusing average-case time complexity over random inputs with deterministic amortized worst-case bounds.',
        distractorPattern: 'Assuming dynamic array doubling takes O(N) amortized time instead of O(1).',
        suggestedRemediation: 'Banker’s credit accounting method and potential function Φ(S) derivations.',
        socraticPrompt: 'How does dynamic array doubling ensure that N insertions take O(N) total time despite occasional O(N) copy spikes?',
        practiceTopic: 'Amortized Analysis & Big-O Bounds',
        historicalTrend: 'improving'
      }
    ],
    students: [
      {
        id: 'stud_cs1',
        name: 'Tyler Reed',
        avatar: 'TR',
        email: 'tyler.r@cs.edu',
        accuracy: 42,
        overallScore: 45,
        criticalWeakTopics: ['DP Recurrences', 'Tree Rotations', 'Amortized Bounds'],
        strongTopics: ['Hash Maps', 'BFS / DFS'],
        practiceQuestionsAttempted: 15,
        status: 'Critical Support',
        lastAssessed: '3 hours ago',
        interventionRecommended: '1-on-1 Socratic session on 0/1 knapsack table tracking.',
        studyTimeMinutes: 40
      },
      {
        id: 'stud_cs2',
        name: 'Maya Lin',
        avatar: 'ML',
        email: 'maya.l@cs.edu',
        accuracy: 64,
        overallScore: 68,
        criticalWeakTopics: ['Red-Black Invariants'],
        strongTopics: ['Dijkstra Algorithm', 'Binary Search'],
        practiceQuestionsAttempted: 40,
        status: 'Needs Review',
        lastAssessed: '1 day ago',
        interventionRecommended: 'Interactive AVL / Red-black rotation practice drills.',
        studyTimeMinutes: 95
      }
    ]
  },

  cohort_organic_chem: {
    cohortId: 'cohort_organic_chem',
    cohortName: 'Organic Chemistry II: Reaction Mechanisms',
    subject: 'Chemistry',
    overallMasteryRate: 62,
    totalAssessed: 26,
    criticalWeaknessCount: 2,
    aiExecutiveSummary: 'Students excel at naming IUPAC conventions (94%), but show consistent errors in predicting stereochemical Walden inversion in SN2 reactions versus carbocation planar racemization in SN1 pathways, particularly under protic vs aprotic solvent conditions.',
    pedagogicalActionPlan: [
      '3D molecular orbital visualization of backside nucleophilic attack and LUMO σ* antibonding orbital interaction.',
      'Solvent polarity and nucleophilicity matrix comparison drills.',
      'Socratic dialogue exploring why polar aprotic solvents supercharge SN2 reaction velocity.'
    ],
    suggestedLessonPlanFocus: 'Stereochemical inversion and E2 anti-periplanar geometry requirements.',
    lastAnalyzedAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    topicWeaknesses: [
      {
        id: 'tw_chem_1',
        topic: 'Nucleophilic Substitution & Elimination',
        subconcept: 'SN1 vs SN2 Mechanisms & Stereochemical Inversion',
        subject: 'Chemistry',
        errorRate: 62,
        averageScore: 44,
        studentsStrugglingCount: 16,
        totalStudentsTested: 26,
        severity: 'critical',
        bloomsLevel: 'Application',
        primaryMisconception: 'Failing to invert chiral centers (R to S) in concerted SN2 reactions or assuming complete racemization in tertiary alkyl halides with neighboring group participation.',
        distractorPattern: '68% chose product with retained stereochemistry for a strong nucleophile in DMSO.',
        suggestedRemediation: 'Diagram σ* backside attack mechanism and enforce Walden inversion rules.',
        socraticPrompt: 'Why is backside attack geometrically mandatory for nucleophilic displacement in an SN2 transition state?',
        practiceTopic: 'SN1 vs SN2 Mechanisms & Stereochemistry',
        historicalTrend: 'stagnant'
      },
      {
        id: 'tw_chem_2',
        topic: 'Elimination Reactions',
        subconcept: 'E2 Anti-Periplanar Conformation & Zaitsev vs Hofmann Rule',
        subject: 'Chemistry',
        errorRate: 50,
        averageScore: 52,
        studentsStrugglingCount: 13,
        totalStudentsTested: 26,
        severity: 'critical',
        bloomsLevel: 'Analysis',
        primaryMisconception: 'Selecting the more substituted alkene even when a bulky base (like t-BuOK) forces Hofmann anti-Zaitsev elimination.',
        distractorPattern: 'Ignoring steric hindrance of bulky potassium tert-butoxide base.',
        suggestedRemediation: 'Compare small bases (NaOEt) vs bulky bases (t-BuOK) with chair conformation Newman projections.',
        socraticPrompt: 'How does steric hindrance in bulky bases prevent access to internal beta-hydrogens in E2 eliminations?',
        practiceTopic: 'E1 & E2 Elimination Regiochemistry',
        historicalTrend: 'declining'
      }
    ],
    students: [
      {
        id: 'stud_c1',
        name: 'Rachel Adams',
        avatar: 'RA',
        email: 'rachel.a@chem.edu',
        accuracy: 44,
        overallScore: 48,
        criticalWeakTopics: ['SN2 Backside Attack', 'E2 Stereochemistry'],
        strongTopics: ['IUPAC Nomenclature', 'Resonance Structures'],
        practiceQuestionsAttempted: 16,
        status: 'Critical Support',
        lastAssessed: '5 hours ago',
        interventionRecommended: '3D Newman projection visualization and 10 reaction mechanism practice drills.',
        studyTimeMinutes: 45
      }
    ]
  }
};

/**
 * Dynamically synthesizes live telemetry from the current user's quizzes, exam results,
 * flashcards, and practice attempts into a custom diagnostic profile.
 */
export function buildLiveUserTelemetryDiagnostic(
  userId: string,
  userName: string,
  quizzes: QuizResult[],
  examResults: ExamSubmissionResult[],
  cards: Flashcard[],
  practiceAttempts: PracticeAttemptRecord[]
): ClassWeaknessDiagnostic {
  // Aggregate accuracy across all attempts
  let totalQuestions = 0;
  let correctQuestions = 0;

  // Track accuracy by topic
  const topicStats: Record<string, { total: number; correct: number; scores: number[]; subject: string; misconceptions: string[] }> = {};

  // 1. Process Quizzes
  quizzes.forEach(q => {
    totalQuestions += q.totalQuestions || 5;
    correctQuestions += q.score || 0;
    const top = q.topic || 'General Practice';
    if (!topicStats[top]) topicStats[top] = { total: 0, correct: 0, scores: [], subject: 'General', misconceptions: [] };
    topicStats[top].total += q.totalQuestions || 5;
    topicStats[top].correct += q.score || 0;
    topicStats[top].scores.push(q.percentage || Math.round(((q.score || 0) / (q.totalQuestions || 5)) * 100));
    if (q.weakAreas && q.weakAreas.length > 0) {
      topicStats[top].misconceptions.push(...q.weakAreas);
    }
  });

  // 2. Process Exam Results
  examResults.forEach(ex => {
    totalQuestions += ex.totalQuestions || 10;
    correctQuestions += ex.correctCount || 0;
    const top = ex.topic || 'Exam Simulation';
    if (!topicStats[top]) topicStats[top] = { total: 0, correct: 0, scores: [], subject: 'Exam', misconceptions: [] };
    topicStats[top].total += ex.totalQuestions || 10;
    topicStats[top].correct += ex.correctCount || 0;
    topicStats[top].scores.push(ex.percentage || 70);
    if (ex.weakAreas && ex.weakAreas.length > 0) {
      topicStats[top].misconceptions.push(...ex.weakAreas);
    }
  });

  // 3. Process Practice Attempts
  practiceAttempts.forEach(pa => {
    totalQuestions++;
    if (pa.isCorrect) correctQuestions++;
    const top = pa.topic || 'Practice Drill';
    if (!topicStats[top]) topicStats[top] = { total: 0, correct: 0, scores: [], subject: 'Practice', misconceptions: [] };
    topicStats[top].total++;
    if (pa.isCorrect) topicStats[top].correct++;
    topicStats[top].scores.push(pa.isCorrect ? 100 : 0);
  });

  // 4. Process struggling Flashcards
  const strugglingCards = cards.filter(c => (c.easeFactor && c.easeFactor < 2.2) || (c.interval && c.interval <= 1));
  strugglingCards.forEach(c => {
    const top = c.topic || 'Flashcard Recall';
    if (!topicStats[top]) topicStats[top] = { total: 0, correct: 0, scores: [], subject: c.subject || 'Recall', misconceptions: [] };
    topicStats[top].total += 2;
    topicStats[top].correct += 0;
    topicStats[top].scores.push(30);
    if (c.keyConcept) topicStats[top].misconceptions.push(`Review SM-2 retrieval cue: ${c.keyConcept}`);
  });

  const hasCompletedAssessments = totalQuestions > 0;
  const overallMastery = hasCompletedAssessments ? Math.round((correctQuestions / totalQuestions) * 100) : null;

  // Convert topicStats into TopicWeaknessItem list
  const topicKeys = Object.keys(topicStats);
  const weaknesses: TopicWeaknessItem[] = [];

  if (topicKeys.length === 0 || !hasCompletedAssessments) {
    // Return pristine uncompleted state awaiting scholar's first assessment
    return {
      cohortId: 'cohort_my_telemetry',
      cohortName: `${userName}’s Diagnostic Telemetry`,
      subject: 'Multi-Disciplinary',
      overallMasteryRate: null,
      isCompleted: false,
      totalAssessed: 0,
      criticalWeaknessCount: 0,
      aiExecutiveSummary: `No completed assessment telemetry recorded yet for ${userName}. Take a practice drill or quiz to calculate real-time topic mastery and error rates.`,
      pedagogicalActionPlan: [
        'Complete 1 quick 5-question Practice Drill on any subject to initiate telemetry baseline.',
        'Review due Flashcards to calibrate active recall intervals.',
        'Engage Socratic AI Tutor to explore new conceptual domains.'
      ],
      suggestedLessonPlanFocus: 'Complete baseline assessments to unlock cognitive weakness diagnostics',
      lastAnalyzedAt: new Date().toISOString(),
      topicWeaknesses: [
        {
          id: 'tw_user_pending_1',
          topic: 'Rotational Dynamics & Torque',
          subconcept: 'Angular Momentum in Off-Center Collisions',
          subject: 'Physics',
          errorRate: null,
          averageScore: null,
          studentsStrugglingCount: 0,
          totalStudentsTested: 0,
          isCompleted: false,
          severity: 'moderate',
          bloomsLevel: 'Application',
          primaryMisconception: 'Assessment pending. Complete practice problems to determine misconception patterns.',
          distractorPattern: 'Awaiting student answers to map distractor tendencies.',
          suggestedRemediation: 'Launch practice questions to diagnose proficiency level.',
          socraticPrompt: 'How do you choose the reference origin when calculating angular momentum during a collision?',
          practiceTopic: 'Rotational Dynamics & Torque',
          historicalTrend: 'stagnant',
          sampleQuestionSnippet: 'A rod pivoted at one end is struck by a clay ball. Is angular momentum conserved about the pivot?'
        },
        {
          id: 'tw_user_pending_2',
          topic: 'Linear Algebra Transformations',
          subconcept: 'Determinants and Geometric Orientation Shifts',
          subject: 'Mathematics',
          errorRate: null,
          averageScore: null,
          studentsStrugglingCount: 0,
          totalStudentsTested: 0,
          isCompleted: false,
          severity: 'moderate',
          bloomsLevel: 'Conceptual',
          primaryMisconception: 'Assessment pending. Complete a practice drill to analyze geometric intuition.',
          distractorPattern: 'Awaiting student answers to map distractor tendencies.',
          suggestedRemediation: 'Launch a practice drill on determinants to calibrate mastery.',
          socraticPrompt: 'What does a negative determinant tell us about the handedness of transformed basis vectors?',
          practiceTopic: 'Matrix Determinants & Transformations',
          historicalTrend: 'stagnant'
        }
      ],
      students: [
        {
          id: userId,
          name: userName,
          avatar: userName.slice(0, 2).toUpperCase(),
          email: `${userId}@scholar.local`,
          accuracy: null,
          overallScore: null,
          isCompleted: false,
          criticalWeakTopics: [],
          strongTopics: [],
          practiceQuestionsAttempted: 0,
          status: 'Needs Review',
          lastAssessed: 'Not assessed yet',
          interventionRecommended: 'Start first practice drill or quiz to calculate diagnostic accuracy.',
          studyTimeMinutes: 0
        }
      ]
    };
  }

  topicKeys.forEach((top, idx) => {
    const st = topicStats[top];
    const isTopicCompleted = st.total > 0;
    const errorRate = isTopicCompleted ? Math.max(0, Math.min(100, Math.round(((st.total - st.correct) / st.total) * 100))) : null;
    const avgScore = errorRate !== null ? 100 - errorRate : null;
    const severity: 'critical' | 'moderate' | 'mild' = (errorRate !== null && errorRate >= 40) ? 'critical' : (errorRate !== null && errorRate >= 20) ? 'moderate' : 'mild';

    weaknesses.push({
      id: `tw_live_${idx}_${Date.now()}`,
      topic: top,
      subconcept: st.misconceptions[0] || `${top} Core Mechanics`,
      subject: st.subject || 'Academic',
      errorRate,
      averageScore: avgScore,
      studentsStrugglingCount: (errorRate !== null && errorRate > 30) ? 1 : 0,
      totalStudentsTested: isTopicCompleted ? 1 : 0,
      isCompleted: isTopicCompleted,
      severity,
      bloomsLevel: (errorRate !== null && errorRate > 50) ? 'Analysis' : 'Application',
      primaryMisconception: st.misconceptions[0] || `Assessment patterns detected during timed sessions in ${top}.`,
      distractorPattern: `Frequent confusion on edge cases and boundary conditions in ${top}.`,
      suggestedRemediation: `Engage with targeted practice questions and Socratic conceptual deconstruction on ${top}.`,
      socraticPrompt: `Can you walk me through the first-principles derivation of ${top}?`,
      practiceTopic: top,
      historicalTrend: (errorRate !== null && errorRate < 35) ? 'improving' : 'stagnant'
    });
  });

  // Sort weaknesses by highest error rate
  weaknesses.sort((a, b) => (b.errorRate ?? -1) - (a.errorRate ?? -1));

  const criticalCount = weaknesses.filter(w => w.severity === 'critical' && w.isCompleted !== false).length;

  return {
    cohortId: 'cohort_my_telemetry',
    cohortName: `${userName}’s Diagnostic Telemetry`,
    subject: 'Personalized Cross-Subject Telemetry',
    overallMasteryRate: overallMastery,
    isCompleted: hasCompletedAssessments,
    totalAssessed: hasCompletedAssessments ? 1 : 0,
    criticalWeaknessCount: criticalCount,
    aiExecutiveSummary: `Diagnostic synthesis based on ${totalQuestions} completed questions: Overall mastery is ${overallMastery}%. ${criticalCount > 0 ? `Identified ${criticalCount} priority weakness area(s) needing targeted reinforcement.` : 'Solid accuracy observed across completed subjects.'}`,
    pedagogicalActionPlan: [
      `Target top priority area: "${weaknesses[0]?.topic || 'Review Topics'}" with 5 practice drill questions.`,
      'Review due SuperMemo SM-2 flashcards to maintain long-term memory retention intervals.',
      'Use Socratic AI tutor to explore root causes of recurring misconceptions.'
    ],
    suggestedLessonPlanFocus: weaknesses[0] ? `Immediate focus: ${weaknesses[0].topic} (${weaknesses[0].subconcept})` : 'Comprehensive subject maintenance',
    lastAnalyzedAt: new Date().toISOString(),
    topicWeaknesses: weaknesses,
    students: [
      {
        id: userId,
        name: userName,
        avatar: userName.slice(0, 2).toUpperCase(),
        email: `${userId}@scholar.local`,
        accuracy: overallMastery,
        overallScore: overallMastery,
        isCompleted: hasCompletedAssessments,
        criticalWeakTopics: weaknesses.filter(w => w.severity === 'critical').map(w => w.topic),
        strongTopics: weaknesses.filter(w => w.severity === 'mild').map(w => w.topic),
        practiceQuestionsAttempted: totalQuestions,
        status: overallMastery !== null && overallMastery < 55 ? 'Critical Support' : overallMastery !== null && overallMastery < 75 ? 'Needs Review' : 'On Track',
        lastAssessed: 'Just now',
        interventionRecommended: weaknesses[0] ? `Start targeted drill in ${weaknesses[0].topic}` : 'Keep up current study pace',
        studyTimeMinutes: 60
      }
    ]
  };
}
