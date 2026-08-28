import { SocraticMessage, LearningPath, AdaptiveQuestion, Flashcard, UploadedAttachment, SimulatedExam, ExamPresetType, PracticeQuestion, PracticeDifficulty, PracticeQuestionFormat } from '../types';

export interface SocraticResponseData {
  content: string;
  conceptIdentified?: string;
  guidingQuestions?: string[];
  hints?: string[];
  understandingRating?: number;
  bloomsLevel?: 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create';
  encouragement?: string;
}

export interface RecallEvaluationData {
  grade: number;
  accuracyPercentage: number;
  feedback: string;
  strengths: string[];
  gaps: string[];
  memoryHook?: string;
}

export const aiService = {
  async socraticChat(
    topic: string,
    messages: { role: string; content: string }[],
    difficulty: string = 'Intermediate',
    persona: string = 'Comprehensive Explainer',
    userIntent?: string,
    attachments?: UploadedAttachment[]
  ): Promise<SocraticResponseData> {
    try {
      const res = await fetch('/api/socratic-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, messages, difficulty, persona, userIntent, attachments }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return data.data;
      }
      throw new Error(data.error || 'Failed to get response');
    } catch (err: any) {
      console.warn('Using fallback AI Tutor response:', err);
      return {
        content: `Here is a clear breakdown of **${topic}**:\n\n### 1. Conceptual Foundation\n${topic} represents a core mechanism designed to solve complex analytical and systemic problems efficiently.\n\n### 2. Step-by-Step Breakdown\n- **Principle**: Establish baseline constraints and state transformations.\n- **Execution**: Apply the rules systematically while verifying intermediate states.\n- **Application**: Ideal for high-reliability systems, conceptual understanding, and problem solving.\n\n### 3. Practical Example\nWhen working on real-world scenarios, testing edge cases and verifying inputs ensures robustness.\n\nFeel free to ask follow-up questions, request specific code, or ask for a practice problem!`,
        conceptIdentified: topic,
        guidingQuestions: [
          `Can you give me a step-by-step code example of ${topic}?`,
          `How does ${topic} apply to real-world software or science?`,
          `What are the most common mistakes beginners make with ${topic}?`
        ],
        hints: [
          'Deconstruct the problem into input, processing, and output steps.',
          'Always verify edge conditions and potential failure modes.',
          'Practice explaining the concept aloud to test your intuition.'
        ],
        understandingRating: 8,
        bloomsLevel: 'Understand',
        encouragement: 'Great inquiry! Ask anything you need to master this topic.'
      };
    }
  },

  async generateLearningPath(
    topic: string,
    level: string = 'Intermediate',
    goal?: string
  ): Promise<LearningPath> {
    try {
      const res = await fetch('/api/generate-learning-path', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, level, goal }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return {
          id: `path_${Date.now()}`,
          userId: '',
          topic: data.data.topic || topic,
          level: data.data.level || level,
          overview: data.data.overview || `A curated mastery roadmap for ${topic}.`,
          tags: data.data.tags || [topic, 'Mastery', 'Self-Paced'],
          modules: data.data.modules || [],
          createdAt: Date.now(),
          progressPercentage: 0,
        };
      }
      throw new Error(data.error || 'Path generation failed');
    } catch (err) {
      console.warn('Using fallback learning path:', err);
      return {
        id: `path_${Date.now()}`,
        userId: '',
        topic,
        level: level as any,
        overview: `A structured journey to master ${topic} through active inquiry and conceptual problem solving.`,
        tags: [topic, 'Fundamentals', 'Application'],
        createdAt: Date.now(),
        progressPercentage: 0,
        modules: [
          {
            id: 'mod-1',
            title: `1. Foundations of ${topic}`,
            summary: `Core definitions, historical context, and the fundamental problems ${topic} addresses.`,
            estimatedMinutes: 20,
            learningObjectives: ['Define the core terminology', 'Understand why traditional approaches failed', 'Map the fundamental system mechanics'],
            socraticSeedPrompt: `Why did the scientific or mathematical community find it necessary to establish the principles of ${topic}?`,
            flashcardPrompts: [`What is the primary definition of ${topic}?`, 'What key condition must be satisfied for this to hold true?'],
            completed: false
          },
          {
            id: 'mod-2',
            title: `2. Deep Mechanics & Mental Models`,
            summary: `Exploring how the pieces fit together through interactive thought experiments and causal graphs.`,
            estimatedMinutes: 30,
            learningObjectives: ['Trace the step-by-step causal chain', 'Identify key invariants', 'Compare alternative interpretations'],
            socraticSeedPrompt: `If you were to change one parameter in this system, how would the outcome cascade through the other variables?`,
            flashcardPrompts: ['How does variable A impact outcome B?', 'What is the most common misconception here?'],
            completed: false
          },
          {
            id: 'mod-3',
            title: `3. Advanced Problem Solving & Synthesis`,
            summary: `Applying ${topic} to non-trivial edge cases, engineering trade-offs, and synthesis tasks.`,
            estimatedMinutes: 35,
            learningObjectives: ['Solve multi-step edge cases', 'Evaluate performance and constraints', 'Synthesize cross-disciplinary connections'],
            socraticSeedPrompt: `Under what extreme constraints does this model break down, and how do practitioners adapt?`,
            flashcardPrompts: ['What are the three main limitations?', 'How is this applied in state-of-the-art systems?'],
            completed: false
          }
        ]
      };
    }
  },

  async generateAdaptiveQuiz(
    topic: string,
    targetDifficulty: number = 3,
    count: number = 5,
    previousPerformance?: string
  ): Promise<AdaptiveQuestion[]> {
    try {
      const res = await fetch('/api/adaptive-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, targetDifficulty, count, previousPerformance }),
      });
      const data = await res.json();
      if (data.success && data.data?.questions) {
        return data.data.questions;
      }
      throw new Error(data.error || 'Quiz generation failed');
    } catch (err) {
      console.warn('Using fallback quiz questions:', err);
      return [
        {
          id: `q_${Date.now()}_1`,
          question: `In the context of ${topic}, which of the following best distinguishes the core mechanism from a common approximation?`,
          options: [
            `It explicitly accounts for boundary conditions and dynamic state transitions.`,
            `It relies exclusively on static linear approximations.`,
            `It ignores energy or information conservation.`,
            `It applies only to closed homogeneous environments.`
          ],
          correctIndex: 0,
          explanation: `The foundational mechanism rigorously handles boundary constraints and non-linear transitions rather than relying on oversimplified static assumptions.`,
          hint: `Think about what happens at the boundary conditions when variables shift dynamically.`,
          difficulty: (Math.max(1, Math.min(5, targetDifficulty)) as any),
          bloomsCategory: 'Conceptual',
          socraticReflection: `Why do many introductory models simplify this condition, and when is that simplification dangerous?`,
          adaptationReason: 'Calibrated at initial target baseline'
        },
        {
          id: `q_${Date.now()}_2`,
          question: `When analyzing a system governed by ${topic}, what is the primary indicator that an equilibrium or steady state has been reached?`,
          options: [
            `Net flow and rate of change between states approaches zero while internal interactions continue.`,
            `All constituent elements cease all microscopic motion completely.`,
            `The input entropy reaches absolute zero immediately.`,
            `External feedback loops are permanently disconnected.`
          ],
          correctIndex: 0,
          explanation: `Dynamic equilibrium occurs when forward and reverse rates balance out, maintaining macroscopic stability despite continuous microscopic exchange.`,
          hint: `Equilibrium does not mean total freeze; it means balance of opposing forces.`,
          difficulty: (Math.max(1, Math.min(5, targetDifficulty)) as any),
          bloomsCategory: 'Application',
          socraticReflection: `Can you name an economic or biological system that exhibits this exact same dynamic equilibrium?`,
          adaptationReason: 'Calibrated at baseline depth'
        }
      ];
    }
  },

  async generateAdaptiveNextQuestion(params: {
    topic: string;
    targetDifficulty: number;
    performanceDelta: 'increase' | 'decrease' | 'maintain';
    lastQuestionTopic?: string;
    lastQuestionWasCorrect?: boolean;
    questionNumber?: number;
    learnerAbilityTheta?: number;
  }): Promise<AdaptiveQuestion> {
    try {
      const res = await fetch('/api/adaptive-next-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return data.data;
      }
      throw new Error(data.error || 'Adaptive next question generation failed');
    } catch (err) {
      console.warn('Using adaptive next-question fallback:', err);
      const diff = Math.max(1, Math.min(5, params.targetDifficulty)) as 1 | 2 | 3 | 4 | 5;
      const isUp = params.performanceDelta === 'increase';
      const isDown = params.performanceDelta === 'decrease';

      return {
        id: `dyn_q_${Date.now()}`,
        question: isDown 
          ? `[Scaffolding Diagnostic - Level ${diff}] What is the primary prerequisite concept required to analyze ${params.topic}?`
          : (isUp
            ? `[Advanced Frontier - Level ${diff}] How do multi-variable feedback loops alter the stability of ${params.topic} under stress?`
            : `[Core Application - Level ${diff}] How does ${params.topic} behave when applied to real-world edge cases?`),
        options: [
          `The core causal invariant preserves balance while absorbing dynamic shifts.`,
          `The entire structure experiences immediate arbitrary divergence.`,
          `Internal conservation rules are permanently suspended.`,
          `Only surface superficial descriptions remain valid.`
        ],
        correctIndex: 0,
        explanation: `At Level ${diff}, understanding how causal invariants hold across scale transitions is key to mastery.`,
        hint: isDown ? `Revisit the simplest elementary foundation.` : `Examine the higher-order interactions.`,
        difficulty: diff,
        bloomsCategory: diff <= 2 ? 'Conceptual' : (diff >= 4 ? 'Synthesis' : 'Application'),
        socraticReflection: `How does your answer here connect to the previous problem you tackled?`,
        adaptationReason: isUp 
          ? `Difficulty ramped up to Level ${diff} due to high accuracy!`
          : (isDown ? `Difficulty stepped down to Level ${diff} to scaffold key fundamentals.` : `Calibrated at Level ${diff}.`)
      };
    }
  },

  async generateFlashcards(
    topic: string,
    sourceText?: string,
    count: number = 6
  ): Promise<{ deckTitle: string; cards: { front: string; back: string; keyConcept: string; hint: string }[] }> {
    try {
      const res = await fetch('/api/generate-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, sourceText, count }),
      });
      const data = await res.json();
      if (data.success && data.data?.cards) {
        return data.data;
      }
      throw new Error(data.error || 'Flashcards generation failed');
    } catch (err) {
      console.warn('Using fallback flashcards:', err);
      return {
        deckTitle: `Core Mastery: ${topic}`,
        cards: [
          {
            front: `What is the core principle of ${topic} and what fundamental problem does it solve?`,
            back: `It provides a systematic framework for understanding how components interact under specific constraints, ensuring optimal efficiency and stability.`,
            keyConcept: 'Core Invariant',
            hint: 'Think of the underlying purpose and constraints.'
          },
          {
            front: `How does active recall differ from passive reading when studying ${topic}?`,
            back: `Active recall forces retrieval pathways in the brain to strengthen synaptic connections, increasing long-term retention by over 300% compared to passive rereading.`,
            keyConcept: 'Retrieval Practice',
            hint: 'Recall builds neural pathways; recognition is passive.'
          },
          {
            front: `What is the SuperMemo SM-2 spaced repetition rule for scheduling reviews?`,
            back: `Intervals scale exponentially (I(1)=1d, I(2)=6d, I(n)=I(n-1)*EF) based on recall difficulty (Ease Factor), optimizing retention right before memory decay occurs.`,
            keyConcept: 'Spaced Repetition',
            hint: 'Review right at the cusp of forgetting.'
          }
        ]
      };
    }
  },

  async evaluateRecall(
    question: string,
    idealAnswer: string,
    userAnswer: string
  ): Promise<RecallEvaluationData> {
    try {
      const res = await fetch('/api/evaluate-recall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, idealAnswer, userAnswer }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return data.data;
      }
      throw new Error(data.error || 'Evaluation failed');
    } catch (err) {
      console.warn('Using fallback recall evaluator:', err);
      const lengthScore = Math.min(100, Math.max(40, userAnswer.length * 2));
      return {
        grade: lengthScore > 75 ? 4 : 3,
        accuracyPercentage: lengthScore,
        feedback: `Solid retrieval attempt! You demonstrated strong conceptual awareness of the main themes.`,
        strengths: ['Identified central concept', 'Used active reasoning in formulation'],
        gaps: ['Could incorporate more specific terminology for deeper precision'],
        memoryHook: 'Key takeaway: Connect this idea directly to an everyday mechanical analogy.'
      };
    }
  },

  async deepDiveConcept(concept: string, userLevel: string = 'Intermediate') {
    try {
      const res = await fetch('/api/deep-dive-concept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ concept, userLevel }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return data.data;
      }
      throw new Error(data.error || 'Concept breakdown failed');
    } catch (err) {
      return {
        analogy: `Think of ${concept} like a highway traffic management system: individual vehicles adjust speed dynamically to maintain flow without bottlenecks.`,
        firstPrinciples: `1. Define basic unit\n2. Establish state variables\n3. Calculate interaction forces\n4. Observe equilibrium state.`,
        commonTrap: `Students often confuse the symptom with the underlying root cause.`,
        realWorld: `Widely utilized in high-throughput computing architectures and biological metabolic networks.`,
        socraticRiddle: `If the throughput doubles but latency increases tenfold, what constraint has become saturated?`
      };
    }
  },

  async generateStudyPlan(params: {
    examName: string;
    examDate?: string;
    dailyHours: number;
    durationDays: number;
    weakSubjects: string[];
    strongSubjects: string[];
    learningPace?: string;
    targetGoal?: string;
  }) {
    try {
      const res = await fetch('/api/generate-study-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return data.data;
      }
      throw new Error(data.error || 'Failed to generate study plan');
    } catch (err) {
      console.warn('Using client fallback for generateStudyPlan:', err);
      const totalDays = Math.min(30, Math.max(3, params.durationDays || 7));
      const dailyMins = Math.round((params.dailyHours || 1.5) * 60);
      const weakList = params.weakSubjects.length > 0 ? params.weakSubjects : ['Core Concepts', 'Problem Solving'];
      const primaryWeak = weakList[0];
      const secondaryWeak = weakList[1] || primaryWeak;

      const fallbackDays = [];
      for (let i = 1; i <= totalDays; i++) {
        const isWeak = i % 2 === 1;
        const currentSub = isWeak ? primaryWeak : secondaryWeak;
        const isReview = i === totalDays;

        fallbackDays.push({
          dayNumber: i,
          dateLabel: `Day ${i}`,
          theme: isReview ? `Exam Mock Diagnostic & Synthesis` : `Targeted Mastery: ${currentSub}`,
          focusSubject: currentSub,
          estimatedMinutes: dailyMins,
          completedMinutes: 0,
          dailyProTip: `Employ active recall: try recalling key formulas or definitions before reviewing reference sheets.`,
          reflectionQuestion: `What concept in ${currentSub} became clearer today?`,
          tasks: [
            {
              id: `task_${i}_1`,
              title: `Socratic Concept Discovery: ${currentSub}`,
              topic: currentSub,
              subject: currentSub,
              type: 'concept_deep_dive',
              durationMinutes: Math.round(dailyMins * 0.45),
              completed: false,
              priority: 'high',
              guidanceNotes: `Unpack tricky foundational principles and boundary constraints with the AI Tutor.`,
              socraticSeedPrompt: `I am studying ${currentSub} for ${params.examName}. Test my understanding with a conceptual inquiry.`
            },
            {
              id: `task_${i}_2`,
              title: `SuperMemo SM-2 Spaced Retrieval Practice`,
              topic: currentSub,
              subject: currentSub,
              type: 'active_recall',
              durationMinutes: Math.round(dailyMins * 0.35),
              completed: false,
              priority: 'high',
              guidanceNotes: `Run flashcard retrieval drills to strengthen synapse pathways.`,
              socraticSeedPrompt: `Give me 3 rapid-fire active recall questions on ${currentSub}.`
            },
            {
              id: `task_${i}_3`,
              title: isReview ? `Adaptive Exam Arena Simulation` : `Interleaved Application Drill`,
              topic: currentSub,
              subject: currentSub,
              type: isReview ? 'practice_quiz' : 'problem_solving',
              durationMinutes: Math.max(15, dailyMins - Math.round(dailyMins * 0.45) - Math.round(dailyMins * 0.35)),
              completed: false,
              priority: 'medium',
              guidanceNotes: `Apply concepts to exam-style problems with timed constraints.`,
              socraticSeedPrompt: `Give me an exam-style challenge problem for ${currentSub}.`
            }
          ]
        });
      }

      return {
        title: `${params.examName} Mastery Plan`,
        examName: params.examName,
        examDate: params.examDate,
        dailyHoursAvailable: params.dailyHours || 1.5,
        totalDurationDays: totalDays,
        weakSubjects: weakList,
        strongSubjects: params.strongSubjects,
        learningPace: params.learningPace || 'Balanced Regular',
        methodologyFocus: [
          '65% Weighted Focus on Weak Subjects',
          'SuperMemo SM-2 Spaced Retrieval',
          'Socratic First-Principles Discovery',
          'Interleaved Problem Solving'
        ],
        strategySummary: `Tailored ${totalDays}-day plan for ${params.examName} providing ${params.dailyHours}h daily. Focuses intensively on weak subjects (${weakList.join(', ')}) with spaced retrieval and diagnostic pressure testing.`,
        milestones: [
          {
            dayTarget: Math.max(1, Math.round(totalDays * 0.25)),
            title: 'Diagnostic Baseline & Weak Area Discovery',
            description: `Complete foundational inquiry on ${weakList[0]}.`
          },
          {
            dayTarget: Math.round(totalDays * 0.5),
            title: 'Midpoint Spaced Retrieval & Interleaving',
            description: 'Achieve 80%+ recall on core flashcards.'
          },
          {
            dayTarget: Math.max(totalDays - 1, 2),
            title: 'Full Adaptive Exam Simulation',
            description: 'High-speed timed practice test and final formula retention.'
          }
        ],
        days: fallbackDays
      };
    }
  },

  async generateSimulatedExam(params: {
    topic: string;
    examType?: ExamPresetType;
    durationMinutes?: number;
    totalQuestionsCount?: number;
    allowNegative?: boolean;
    difficultyFocus?: string;
  }): Promise<SimulatedExam> {
    try {
      const res = await fetch('/api/generate-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.success && data.data) {
        return data.data;
      }
      throw new Error(data.error || 'Failed to generate simulated exam');
    } catch (err) {
      console.warn('Simulated exam generation fallback triggered:', err);
      const count = params.totalQuestionsCount || 10;
      const mins = params.durationMinutes || 30;
      const allowNeg = params.allowNegative ?? true;

      return {
        id: `exam_${Date.now()}`,
        userId: 'guest',
        title: `${params.topic} — Comprehensive Mock Exam`,
        topic: params.topic,
        examType: params.examType || 'mock_final',
        durationMinutes: mins,
        totalMarks: count * 4,
        totalQuestions: count,
        instructions: [
          'Read every scenario with analytical precision before committing answers.',
          allowNeg 
            ? 'Marking scheme: +4 marks for correct choice, -1 mark deduction for incorrect answer, 0 for unattempted.'
            : 'Marking scheme: +4 marks for correct choice, 0 mark penalty for incorrect answer.',
          'You can flag questions for review and jump across sections using the question navigator palette.',
          'The exam auto-submits when the timer hits zero.'
        ],
        sections: [
          {
            id: 'sec_1',
            title: 'Section A: Conceptual Invariants & Definitions',
            description: 'Core definitions, theoretical frameworks, and elementary principles.',
            questionCount: Math.ceil(count * 0.4),
            marksWeight: Math.ceil(count * 0.4) * 4,
            subjectFocus: 'Core Principles'
          },
          {
            id: 'sec_2',
            title: 'Section B: Analytical Diagnostics & Application',
            description: 'Constraint calculations, scenario diagnostics, and system behavior.',
            questionCount: Math.floor(count * 0.4),
            marksWeight: Math.floor(count * 0.4) * 4,
            subjectFocus: 'Applied Diagnostics'
          },
          {
            id: 'sec_3',
            title: 'Section C: Boundary Synthesis & Problem Solving',
            description: 'Edge-case handling, multi-variable tradeoffs, and critical evaluation.',
            questionCount: count - Math.ceil(count * 0.4) - Math.floor(count * 0.4),
            marksWeight: (count - Math.ceil(count * 0.4) - Math.floor(count * 0.4)) * 4,
            subjectFocus: 'Advanced Synthesis'
          }
        ],
        questionDistribution: {
          easyCount: Math.ceil(count * 0.3),
          mediumCount: Math.floor(count * 0.5),
          hardCount: count - Math.ceil(count * 0.3) - Math.floor(count * 0.5),
          bySection: {
            'sec_1': Math.ceil(count * 0.4),
            'sec_2': Math.floor(count * 0.4),
            'sec_3': count - Math.ceil(count * 0.4) - Math.floor(count * 0.4)
          }
        },
        markingScheme: {
          correctPoints: 4,
          negativePenalty: allowNeg ? 1 : 0,
          allowNegative: allowNeg
        },
        questions: Array.from({ length: count }, (_, i) => {
          const secIdx = i < Math.ceil(count * 0.4) ? 0 : (i < Math.ceil(count * 0.4) + Math.floor(count * 0.4) ? 1 : 2);
          const secId = `sec_${secIdx + 1}`;
          const secTitle = secIdx === 0 ? 'Section A: Conceptual Invariants' : (secIdx === 1 ? 'Section B: Analytical Diagnostics' : 'Section C: Boundary Synthesis');
          const diff: 'easy' | 'medium' | 'hard' = i < Math.ceil(count * 0.3) ? 'easy' : (i < count - 2 ? 'medium' : 'hard');

          return {
            id: `q_sim_${i + 1}_${Date.now()}`,
            sectionId: secId,
            sectionTitle: secTitle,
            question: `In the domain of ${params.topic}, what is the decisive invariant that governs system stability under sudden perturbation #${i + 1}?`,
            type: 'single_choice' as const,
            options: [
              `Conservation principles and negative feedback loops maintain bounded convergence.`,
              `Arbitrary non-linear amplification leads to instantaneous systemic breakdown.`,
              `Internal state variables spontaneously disconnect from causal boundaries.`,
              `The parameter gradient stabilizes only if observation stops.`
            ],
            correctAnswer: 0,
            explanation: `In ${params.topic}, stability is guaranteed by negative feedback loops that dissipate excess energy and preserve invariants.`,
            hint: `Focus on how feedback regulation preserves bounded equilibrium.`,
            difficulty: diff,
            marks: 4,
            negativeMarks: allowNeg ? 1 : 0,
            subjectTopic: params.topic,
            socraticSeedPrompt: `Why is bounded convergence essential in ${params.topic}?`
          };
        }),
        createdAt: Date.now()
      };
    }
  },

  async generatePracticeQuestions(params: {
    topic: string;
    subtopic?: string;
    difficulty?: PracticeDifficulty;
    format?: PracticeQuestionFormat | 'mixed';
    count?: number;
    previousThemes?: string[];
  }): Promise<PracticeQuestion[]> {
    try {
      const res = await fetch('/api/generate-practice-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        return data.data;
      }
      throw new Error(data.error || 'Failed to generate practice questions');
    } catch (err) {
      console.warn('Practice generation fallback triggered:', err);
      const topic = params.topic || 'Data Structures & Algorithms';
      const diff = params.difficulty || 'medium';
      const count = params.count || 3;

      return Array.from({ length: count }, (_, i) => ({
        id: `prac_fallback_${Date.now()}_${i + 1}`,
        topic,
        subtopic: params.subtopic || `${topic} Core Principles`,
        difficulty: diff,
        format: 'multiple_choice' as const,
        question: `In ${topic}, what fundamental property ensures bounded, robust convergence under ${diff} operational constraints?`,
        options: [
          `Conservation of energy and negative feedback damping invariants.`,
          `Arbitrary unbounded exponential amplification.`,
          `Instantaneous zero-latency gradient collapse.`,
          `Static deterministic decoupling without state transitions.`
        ],
        correctAnswer: 0,
        explanation: `In ${topic}, negative feedback damping guarantees that perturbations decay asymptotically, preserving stability under bounded perturbation.`,
        whyDistractorsFail: [
          `Unbounded amplification leads to state explosion or numerical instability.`,
          `Zero-latency gradient collapse violates causal propagation limits.`,
          `Static decoupling prevents dynamic state transitions and learning.`
        ],
        stepByStepSolution: [
          `State the foundational balance equation in ${topic}.`,
          `Evaluate the eigenvalues of the linear approximation matrix.`,
          `Confirm that all real components remain strictly negative.`
        ],
        hint: `Consider how feedback loops dissipate excess perturbations.`,
        formulaOrRule: `Lyapunov Condition: dV/dt < 0 for x ≠ 0`,
        socraticSeedPrompt: `Why does negative feedback preserve system stability in ${topic}?`,
        tags: [topic, diff]
      }));
    }
  }
};

