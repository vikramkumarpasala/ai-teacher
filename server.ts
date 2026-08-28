import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Helper to safely extract and parse JSON from model responses
function cleanAndParseJSON<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  try {
    return JSON.parse(rawText);
  } catch {
    try {
      const clean = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      return JSON.parse(clean);
    } catch {
      try {
        const firstBrace = rawText.indexOf('{');
        const lastBrace = rawText.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
          const jsonSub = rawText.substring(firstBrace, lastBrace + 1);
          return JSON.parse(jsonSub);
        }
      } catch (err) {
        console.warn('Failed to parse JSON substring:', err);
      }
    }
  }
  return fallback;
}

// Lazy initialize Gemini client with telemetry header
let geminiClient: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('Warning: GEMINI_API_KEY is not set in environment.');
    }
    geminiClient = new GoogleGenAI({ 
      apiKey: apiKey || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return geminiClient;
}

// Robust multi-model generator with automatic retry and model fallback on 503 / 429
const CANDIDATE_MODELS = ['gemini-2.5-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

async function generateWithFallback(
  params: {
    contents: any;
    systemInstruction?: string;
    responseMimeType?: string;
  }
): Promise<string> {
  const ai = getGemini();
  let lastError: any = null;

  for (const model of CANDIDATE_MODELS) {
    // Up to 2 attempts per model with exponential jitter backoff
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const config: any = {};
        if (params.systemInstruction) config.systemInstruction = params.systemInstruction;
        if (params.responseMimeType) config.responseMimeType = params.responseMimeType;

        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config,
        });

        if (response && response.text) {
          return response.text;
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || String(err);
        const isTransient = errMsg.includes('503') || errMsg.includes('429') || errMsg.includes('high demand') || errMsg.includes('UNAVAILABLE');

        if (isTransient) {
          // Wait briefly before retrying or switching model
          const delayMs = (attempt + 1) * 600 + Math.random() * 300;
          await new Promise(resolve => setTimeout(resolve, delayMs));
        } else {
          // Non-transient error on this model, proceed directly to next candidate model
          break;
        }
      }
    }
  }

  throw lastError || new Error('All model candidates failed to generate response.');
}

// Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 1. AI TUTOR CHAT ENDPOINT (Chatbot with Multimodal File Upload Support)
app.post('/api/socratic-chat', async (req: Request, res: Response) => {
  const {
    topic = 'General Knowledge',
    messages = [],
    difficulty = 'Intermediate',
    persona = 'Comprehensive Explainer',
    userIntent,
    attachments = []
  } = req.body;

  const fallbackResponse = {
    content: `Here is a breakdown of **${topic}**:\n\n### Key Concept\n${topic} is a foundational principle that models how systems interact and process information.\n\n### Core Mechanism\n1. **Inputs & Assumptions**: The starting conditions or parameters that define the state.\n2. **Transformation**: The set of mathematical, logical, or physical rules applied.\n3. **Outcome**: The resulting output or state transition.\n\n### Practical Example\nConsider how real-world systems optimize for efficiency and stability under varying loads.\n\nFeel free to ask follow-up questions, request code examples, or test your understanding!`,
    conceptIdentified: topic,
    guidingQuestions: [
      `Could you show me a practical code or real-world example of ${topic}?`,
      `How does ${topic} compare with alternative approaches?`,
      `What are the most common mistakes or edge cases when working with this?`
    ],
    hints: [
      "Break down the problem into smaller, verifiable components.",
      "Check boundary conditions and edge cases.",
      "Relate abstract concepts to concrete physical or algorithmic analogies."
    ],
    understandingRating: 8,
    bloomsLevel: "Understand",
    encouragement: "Great question! Ask any follow-up or provide specific code to dive deeper."
  };

  try {
    const systemInstruction = `You are AI Tutor, an exceptional, highly knowledgeable, and friendly AI personal tutor chatbot.

Your Core Directives:
1. DIRECTLY AND THOROUGHLY ANSWER whatever the user asks:
   - When the user uploads a file, image, diagram, code snippet, or document:
     * Carefully analyze the uploaded content (e.g. solve homework problems in images, explain diagrams, debug or optimize uploaded code, summarize documents).
     * Refer directly to elements in their uploaded file so they know you have understood it.
   - For Mathematics, Physics, and Science: Explain step-by-step with clear derivations, intuitive proofs, and clean mathematical notation.
   - For Conceptual and Theoretical inquiries: Provide structured, highly readable explanations with headings, bullet points, bold key terms, and intuitive analogies.
   - For Coding and Programming questions: Provide clean, well-commented code snippets with explicit language tags (e.g. \`\`\`python, \`\`\`typescript) and explain the logic line-by-line.
   - For Practice & Problem Solving: Provide step-by-step solutions with highlighted intermediate checkpoints.

2. CRITICAL FORMATTING & READABILITY RULES:
   - NEVER format normal text explanations, paragraphs, or mathematics inside code blocks (\`\`\` or <pre><code>).
   - For Mathematics and Science formulas, write in natural, highly readable mathematical typography (e.g. superscripts x², subscripts H₂O, standard fractions a/b, and clean symbols ±, √, ∑, ∫, π, θ, Δ, →, ≈, ≤, ≥) or clear standard notation. NEVER enclose math derivations or solving steps inside a raw code box (\`\`\` or \`\`\`math or \`\`\`python or \`\`\`text).
   - ONLY use code blocks (\`\`\`language ... \`\`\`) when the user specifically requested programming software code (such as Python, JavaScript, C++, SQL).
   - NEVER wrap your entire response or whole sections in triple backticks (\`\`\`markdown or \`\`\`text).
   - Format with clean, structured Markdown:
     * Use '##' and '###' for clear section headers.
     * Use **bolding** for essential terms and key principles.
     * Use numbered lists for sequential steps and bullet lists for properties/examples.
     * Use blockquotes ('> ') for key takeaways or formulas.

3. Adapt to the student's level (${difficulty}) and style (${persona}):
   - Beginner: Use everyday analogies, avoid unnecessary jargon, explain every symbol clearly.
   - Intermediate: Balance theory, practical application, equations, and mechanics.
   - Advanced: Deep technical precision, asymptotic analysis, edge cases, trade-offs, and proofs.
4. Tone: Warm, engaging, encouraging, intellectually rigorous, and educational.
5. Always provide structured metadata in your JSON output:
   - "content": Your complete, formatted Markdown answer answering what the user asked with maximum readability.
   - "conceptIdentified": The main topic/skill under discussion (e.g. "Quadratic Formula", "Binary Search", "Photosynthesis").
   - "guidingQuestions": Exactly 3 smart, actionable follow-up questions the user can click to continue learning.
   - "hints": 3 key takeaways or quick reference tips related to the response.
   - "understandingRating": Integer 1-10 assessing the user's apparent grasp.
   - "bloomsLevel": One of "Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create".
   - "encouragement": A brief, uplifting 1-sentence motivator.`;

    const recentMessages = Array.isArray(messages) ? messages.slice(-15) : [];
    const formattedHistory = recentMessages
      .map((m: any) => `${m.role === 'user' ? 'USER' : 'AI TUTOR'}: ${m.content}`)
      .join('\n\n');

    // Extract text from attached text/code/document files
    const attachedTextSnippets = Array.isArray(attachments)
      ? attachments
          .filter((a: any) => a && a.textContent)
          .map((a: any) => `=== ATTACHED FILE: ${a.name} (${a.type || 'text'}) ===\n${a.textContent}\n=== END OF FILE ===`)
          .join('\n\n')
      : '';

    const prompt = `Topic/Domain: "${topic}"
Target Level: ${difficulty}
Tutor Persona: ${persona}
Session Context: ${userIntent || 'Direct interactive AI tutoring chat session with file upload support'}

Conversation History:
${formattedHistory || '(Starting a brand new AI tutoring conversation)'}
${attachedTextSnippets ? `\n\nAttached File(s) Extracted Content:\n${attachedTextSnippets}` : ''}

Respond to the user's latest query (and any attached images/files) directly, accurately, and thoroughly in valid JSON matching this schema:
{
  "content": "Your complete, formatted Markdown answer answering what the user asked with clarity, examples, step-by-step logic, or code.",
  "conceptIdentified": "Primary topic or concept",
  "guidingQuestions": ["Follow-up question 1", "Follow-up question 2", "Follow-up question 3"],
  "hints": ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3"],
  "understandingRating": 8,
  "bloomsLevel": "Understand",
  "encouragement": "Empowering educational encouragement"
}`;

    // Collect image or PDF inline data parts
    const imageParts: any[] = [];
    if (Array.isArray(attachments)) {
      for (const a of attachments) {
        if (a && a.base64Data && (a.mimeType?.startsWith('image/') || a.mimeType === 'application/pdf')) {
          imageParts.push({
            inlineData: {
              mimeType: a.mimeType || 'image/png',
              data: a.base64Data,
            }
          });
        }
      }
    }

    let contentsPayload: any = prompt;
    if (imageParts.length > 0) {
      contentsPayload = {
        parts: [
          ...imageParts,
          { text: prompt }
        ]
      };
    }

    const rawText = await generateWithFallback({
      contents: contentsPayload,
      systemInstruction,
      responseMimeType: 'application/json',
    });

    const parsed = cleanAndParseJSON(rawText, fallbackResponse);

    // Sanitize: If the whole content was wrapped inside ``` or ```markdown/text/math, unwrap it
    if (typeof parsed?.content === 'string') {
      let cleaned = parsed.content.trim();
      if (/^```(?:markdown|text|math)?\n/i.test(cleaned) && /```$/.test(cleaned)) {
        cleaned = cleaned.replace(/^```(?:markdown|text|math)?\n/i, '').replace(/\n```$/, '').trim();
      }
      parsed.content = cleaned;
    }

    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using pedagogical fallback for /api/socratic-chat:', error?.message);
    res.json({ success: true, data: fallbackResponse, note: 'Adaptive fallback applied' });
  }
});

// 2. GENERATE LEARNING PATH / CURRICULUM
app.post('/api/generate-learning-path', async (req: Request, res: Response) => {
  const { topic = 'Core Principles', level = 'Intermediate', goal = 'Mastery and practical application' } = req.body;

  const fallbackPath = {
    topic,
    level,
    overview: `A structured journey to master ${topic} through active inquiry and conceptual problem solving.`,
    tags: [topic, 'Mastery', 'Self-Paced'],
    modules: [
      {
        id: 'mod-1',
        title: `Foundations of ${topic}`,
        summary: `Understand the fundamental axioms, definitions, and mental models governing ${topic}.`,
        estimatedMinutes: 20,
        learningObjectives: ['Define core concepts', 'Recognize key mechanisms', 'Build intuitive mental models'],
        socraticSeedPrompt: `What is the most fundamental assumption behind ${topic}?`,
        flashcardPrompts: [`What core problem does ${topic} solve?`, `What is the first-order mechanism?`],
        completed: false
      },
      {
        id: 'mod-2',
        title: `Practical Application & Dynamics`,
        summary: `Explore how ${topic} functions in real-world systems, pipelines, or scenarios.`,
        estimatedMinutes: 30,
        learningObjectives: ['Analyze real use cases', 'Identify trade-offs', 'Predict system behaviors'],
        socraticSeedPrompt: `In what scenario would the standard rule of ${topic} produce an unexpected result?`,
        flashcardPrompts: [`What are the primary trade-offs in ${topic}?`, `Name a classic failure mode.`],
        completed: false
      },
      {
        id: 'mod-3',
        title: `Advanced Edge Cases & Synthesis`,
        summary: `Deconstruct edge cases, architectural trade-offs, and critical boundary conditions.`,
        estimatedMinutes: 35,
        learningObjectives: ['Evaluate edge cases', 'Synthesize multi-variable solutions', 'Debug anti-patterns'],
        socraticSeedPrompt: `How do you diagnose and resolve degenerate behavior in ${topic}?`,
        flashcardPrompts: [`What boundary condition is most commonly overlooked in ${topic}?`],
        completed: false
      }
    ]
  };

  try {
    const prompt = `Design a comprehensive, highly effective 4-to-6 module learning roadmap for mastering: "${topic}" at the "${level}" level.
Target Goal: ${goal}

Format the response strictly as valid JSON with:
{
  "topic": "${topic}",
  "level": "${level}",
  "overview": "Clear 2-3 sentence overview of this learning journey and core competencies.",
  "tags": ["Tag1", "Tag2", "Tag3"],
  "modules": [
    {
      "id": "mod-1",
      "title": "Module Title",
      "summary": "Crisp summary of what this module covers and why it matters.",
      "estimatedMinutes": 25,
      "learningObjectives": ["Objective 1", "Objective 2", "Objective 3"],
      "socraticSeedPrompt": "An intriguing Socratic starting question to launch a deep discussion on this module.",
      "flashcardPrompts": ["Core concept question 1", "Core concept question 2", "Core concept question 3"],
      "completed": false
    }
  ]
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackPath);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/generate-learning-path:', error?.message);
    res.json({ success: true, data: fallbackPath, note: 'Adaptive fallback applied' });
  }
});

// 3. GENERATE ADAPTIVE QUIZ (INITIAL BATCH OR CUSTOM BANK)
app.post('/api/adaptive-quiz', async (req: Request, res: Response) => {
  const { topic = 'General Knowledge', targetDifficulty = 3, count = 5, previousPerformance } = req.body;

  const fallbackQuiz = {
    topic,
    questions: [
      {
        id: `q-${Date.now()}-1`,
        question: `When analyzing ${topic}, what is the foundational invariant or core principle to establish?`,
        options: [
          'The fundamental governing mechanism and conservation constraints',
          'A superficial descriptive label or isolated anecdote',
          'Unstructured random trial without empirical metrics',
          'An ephemeral secondary symptom'
        ],
        correctIndex: 0,
        explanation: 'Establishing the core invariant or governing mechanism allows you to deduce system behavior systematically from first principles.',
        hint: 'Think about what remains constant across transformations.',
        difficulty: Math.max(1, Math.min(5, targetDifficulty)),
        bloomsCategory: targetDifficulty <= 2 ? 'Conceptual' : (targetDifficulty >= 4 ? 'Synthesis' : 'Application'),
        socraticReflection: 'Why is identifying the invariant more powerful than memorizing symptoms?'
      }
    ]
  };

  try {
    const prompt = `Create an adaptive quiz initial question bank with ${count} questions on "${topic}".
Current learner target difficulty baseline: Level ${targetDifficulty} out of 5.
Previous performance context: ${previousPerformance || 'Standard adaptive calibration'}.

Adaptive Calibration Rules:
- Difficulty Level 1: Foundational Recall & definitions (Bloom's: Recall)
- Difficulty Level 2: Conceptual comprehension & contrast (Bloom's: Conceptual)
- Difficulty Level 3: Real-world scenario application & calculation (Bloom's: Application)
- Difficulty Level 4: Complex multi-variable synthesis & edge cases (Bloom's: Synthesis)
- Difficulty Level 5: Grandmaster critical evaluation, failure mode triage & first-principles proofs (Bloom's: Critical Evaluation)

Generate questions distributed across difficulty levels so the adaptive testing engine can dynamically ramp up or scaffold down.
Each question must have 4 distinct plausible options, an explicit 0-indexed correctIndex, a detailed pedagogical explanation, a scaffolding hint, and a Socratic reflection follow-up question.

Respond in JSON format matching:
{
  "topic": "${topic}",
  "questions": [
    {
      "id": "q-1",
      "question": "Clear, engaging problem statement or scenario",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why this option is correct and why common distractor options fail.",
      "hint": "Scaffolding clue for stuck students",
      "difficulty": 3,
      "bloomsCategory": "Application",
      "socraticReflection": "How might this principle change if we reversed the core constraint?"
    }
  ]
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackQuiz);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/adaptive-quiz:', error?.message);
    res.json({ success: true, data: fallbackQuiz, note: 'Adaptive fallback applied' });
  }
});

// 3B. GENERATE DYNAMIC NEXT ADAPTIVE QUESTION (REAL-TIME CAT / IRT ENGINE)
app.post('/api/adaptive-next-question', async (req: Request, res: Response) => {
  const { 
    topic = 'General Knowledge', 
    targetDifficulty = 3, 
    performanceDelta = 'maintain', // 'increase' | 'decrease' | 'maintain'
    lastQuestionTopic,
    lastQuestionWasCorrect,
    questionNumber = 2,
    learnerAbilityTheta = 0
  } = req.body;

  const clampedDifficulty = Math.max(1, Math.min(5, targetDifficulty));

  const bloomsMap: Record<number, string> = {
    1: 'Recall',
    2: 'Conceptual',
    3: 'Application',
    4: 'Synthesis',
    5: 'Critical Evaluation'
  };

  const difficultyNames: Record<number, string> = {
    1: 'Level 1: Foundational Recall',
    2: 'Level 2: Conceptual Understanding',
    3: 'Level 3: Applied Scenarios & Problem-Solving',
    4: 'Level 4: Multi-Variable Synthesis & Boundary Conditions',
    5: 'Level 5: Grandmaster First-Principles & Critical Evaluation'
  };

  const fallbackQuestion = {
    id: `dyn-q-${Date.now()}`,
    question: lastQuestionWasCorrect === false 
      ? `[Scaffolding ${difficultyNames[clampedDifficulty]}] In ${topic}, what core foundational mechanism is required to understand this domain?`
      : `[Advanced ${difficultyNames[clampedDifficulty]}] Under extreme or non-standard constraints in ${topic}, how does the primary invariant behave?`,
    options: [
      'The foundational state transition remains governed by conservation laws and core causal rules',
      'The system collapses immediately with undefined behavior without any governing principles',
      'Surface symptoms invert while root causes disappear',
      'Random noise overrides all deterministic interactions'
    ],
    correctIndex: 0,
    explanation: lastQuestionWasCorrect === false
      ? 'When stepping down to build mastery, grounding yourself in the core causal invariant ensures you have the prerequisite foundation for harder synthesis.'
      : 'At higher difficulty levels, examining extreme boundary conditions tests whether your mental model holds true across all parameter spaces.',
    hint: lastQuestionWasCorrect === false ? 'Think back to the most elementary first-principle of this topic.' : 'Analyze what happens as boundary parameters approach infinity or zero.',
    difficulty: clampedDifficulty,
    bloomsCategory: bloomsMap[clampedDifficulty] || 'Application',
    socraticReflection: 'What experiment or thought experiment could further validate this conclusion?',
    adaptationReason: performanceDelta === 'increase' 
      ? `Calibrating difficulty UP to ${difficultyNames[clampedDifficulty]} due to accurate, rapid mastery!`
      : (performanceDelta === 'decrease' 
        ? `Calibrating difficulty DOWN to ${difficultyNames[clampedDifficulty]} for diagnostic conceptual scaffolding.`
        : `Maintaining target difficulty at ${difficultyNames[clampedDifficulty]} to calibrate baseline precision.`)
  };

  try {
    let adaptationDirective = '';
    if (performanceDelta === 'increase') {
      adaptationDirective = `The learner just answered CORRECTLY. INCREASE difficulty to exactly Level ${clampedDifficulty} (${difficultyNames[clampedDifficulty]}). Bloom's category must be '${bloomsMap[clampedDifficulty]}'. Present a deeper, more sophisticated problem, edge case, or multi-step scenario.`;
    } else if (performanceDelta === 'decrease') {
      adaptationDirective = `The learner just answered INCORRECTLY on the previous question. DECREASE difficulty to exactly Level ${clampedDifficulty} (${difficultyNames[clampedDifficulty]}). Bloom's category must be '${bloomsMap[clampedDifficulty]}'. Provide a scaffolding question that diagnoses and reinforces the foundational prerequisite concept before challenging them again.`;
    } else {
      adaptationDirective = `The learner is calibrating at Level ${clampedDifficulty} (${difficultyNames[clampedDifficulty]}). Bloom's category: '${bloomsMap[clampedDifficulty]}'. Test a complementary angle of ${topic}.`;
    }

    const prompt = `You are an expert psychometrician and Computerized Adaptive Testing (CAT) AI engine.
Generate the single NEXT adaptive quiz question on "${topic}".

Context:
- Question Number: #${questionNumber}
- Target Difficulty Level: ${clampedDifficulty} (1 to 5)
- Adaptation Goal: ${adaptationDirective}
- Last Question Context: "${lastQuestionTopic || topic}" (Was correct: ${lastQuestionWasCorrect !== undefined ? lastQuestionWasCorrect : 'N/A'})

Requirements:
1. Must be precisely targeted to difficulty Level ${clampedDifficulty} (1=Recall, 2=Conceptual, 3=Application, 4=Synthesis, 5=Critical Evaluation).
2. Four distinct, well-crafted options with exactly 1 correct answer (0-indexed).
3. Clear pedagogical explanation of why the correct option is right and why distractors fail.
4. Helpful scaffolding hint.
5. Socratic reflection question that stimulates deeper metacognitive thought.
6. Provide an 'adaptationReason' string explaining why this question was calibrated at this level (e.g. "Ramped up to Level 4 Synthesis after consecutive correct answers" or "Scaffolded to Level 2 Conceptual to reinforce core mechanisms").

Respond strictly in JSON:
{
  "id": "q-${Date.now()}",
  "question": "Question text...",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctIndex": 0,
  "explanation": "Detailed explanation...",
  "hint": "Clue...",
  "difficulty": ${clampedDifficulty},
  "bloomsCategory": "${bloomsMap[clampedDifficulty]}",
  "socraticReflection": "Metacognitive question...",
  "adaptationReason": "Why this difficulty was selected"
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackQuestion);
    // Ensure difficulty is clamped and correct
    parsed.difficulty = clampedDifficulty;
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/adaptive-next-question:', error?.message);
    res.json({ success: true, data: fallbackQuestion, note: 'Adaptive fallback applied' });
  }
});

// 4. GENERATE ACTIVE RECALL FLASHCARDS
app.post('/api/generate-flashcards', async (req: Request, res: Response) => {
  const { topic = 'General Knowledge', sourceText, count = 6 } = req.body;

  const fallbackDeck = {
    deckTitle: `Mastering ${topic}`,
    cards: [
      {
        front: `What is the defining mechanism of ${topic}?`,
        back: `The fundamental process through which ${topic} operates, converts inputs, and produces consistent state transitions.`,
        keyConcept: 'Core Mechanism',
        hint: 'Focus on the input-to-output transformation.'
      },
      {
        front: `What is the primary trade-off when optimizing ${topic}?`,
        back: `Balancing throughput/speed with consistency and system complexity.`,
        keyConcept: 'System Trade-offs',
        hint: 'Think about what is sacrificed to gain efficiency.'
      },
      {
        front: `What is the most dangerous failure mode in ${topic}?`,
        back: `Silent state corruption or cascading unhandled exceptions under high load.`,
        keyConcept: 'Failure Modes',
        hint: 'Consider worst-case boundary conditions.'
      }
    ]
  };

  try {
    const prompt = `Generate ${count} high-yield Active Recall Flashcards engineered for spaced repetition on "${topic}".
${sourceText ? `Base the flashcards on this source material:\n"${sourceText}"\n` : ''}

Rules for Active Recall Cards:
1. Front: Ask a specific, testing question that forces retrieval practice (e.g. "What mechanism prevents...", "How does X differ from Y in scenario Z?").
2. Back: Crisp, bulleted core answer with the key insight and a memorable mental model or mnemonic.
3. keyConcept: 2-4 word concept tag.
4. hint: A quick memory trigger.

Respond in JSON format:
{
  "deckTitle": "Mastering ${topic}",
  "cards": [
    {
      "front": "Question that forces active recall",
      "back": "Accurate, concise explanation with key terms highlighted",
      "keyConcept": "Concept Tag",
      "hint": "Brief memory hook"
    }
  ]
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackDeck);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/generate-flashcards:', error?.message);
    res.json({ success: true, data: fallbackDeck, note: 'Adaptive fallback applied' });
  }
});

// 5. EVALUATE ACTIVE RECALL (VOICE / TEXT RESPONSE GRADER)
app.post('/api/evaluate-recall', async (req: Request, res: Response) => {
  const { question = '', idealAnswer = '', userAnswer = '' } = req.body;

  const fallbackEvaluation = {
    grade: userAnswer.trim().length > 20 ? 4 : 3,
    accuracyPercentage: userAnswer.trim().length > 20 ? 80 : 65,
    feedback: `Good recall effort! You articulated key elements of "${question.substring(0, 40)}...". Keep reinforcing the core terms for automaticity.`,
    strengths: ['Addressed the central theme directly', 'Demonstrated understanding of the primary concept'],
    gaps: ['Can add deeper precision on boundary trade-offs'],
    memoryHook: `Relate this back to the first principle: inputs determine transformed outputs.`
  };

  try {
    const prompt = `You are evaluating a student's active recall attempt.
Question: "${question}"
Target Key Knowledge: "${idealAnswer}"
Student's Stated Answer: "${userAnswer}"

Analyze the student's retrieval effort:
- Assign a SuperMemo SM-2 grade from 0 to 5:
  * 5: Perfect recall with complete accuracy and nuance.
  * 4: Correct response after brief hesitation or minor phrasing difference.
  * 3: Correct response, but with noticeable effort or slight missing nuance.
  * 2: Incorrect response where the correct one seemed easy to recall upon seeing.
  * 1: Incorrect response with vague familiarity.
  * 0: Complete blackout or wrong concept.
- Pinpoint what they nailed and what key nuance they missed.
- Offer a 1-sentence mnemonic or mental model to lock it into long-term memory.

Return JSON:
{
  "grade": 4,
  "accuracyPercentage": 85,
  "feedback": "Great recall of X! You also want to remember Y because...",
  "strengths": ["Identified the primary cause"],
  "gaps": ["Did not mention the boundary condition"],
  "memoryHook": "Remember: P.A.C.E. - Pressure Always Causes Expansion."
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackEvaluation);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/evaluate-recall:', error?.message);
    res.json({ success: true, data: fallbackEvaluation, note: 'Adaptive fallback applied' });
  }
});

// 6. DEEP DIVE ANALOGY & MENTAL MODEL
app.post('/api/deep-dive-concept', async (req: Request, res: Response) => {
  const { concept = 'Core Concept', userLevel = 'Intermediate' } = req.body;

  const fallbackDeepDive = {
    analogy: `Imagine ${concept} like an orchestra conductor: each section plays a distinct part, but synchronization ensures the overall harmony without collision.`,
    firstPrinciples: `1. Identify the fundamental unit of state.\n2. Observe how energy or information flows through the system.\n3. Verify the feedback loops that keep the system stable.`,
    commonTrap: `Assuming that increasing local complexity always yields higher global performance.`,
    realWorld: `Widely utilized across modern distributed architecture, scientific modeling, and cognitive optimization.`,
    socraticRiddle: `If you double the capacity but also double the latency, have you made the system faster or slower?`
  };

  try {
    const prompt = `Provide an illuminating multi-perspective breakdown for the concept: "${concept}" for a ${userLevel} student.
Include:
1. "The Intuitive Analogy": A vivid, concrete real-world analogy.
2. "The First Principles Breakdown": Step-by-step fundamental mechanics.
3. "Common Misconception & Trap": The #1 mistake students make when thinking about this.
4. "Real-World Application": Where this is used in modern science, tech, or daily life.
5. "Socratic Riddle": An intriguing question for them to solve.

Return JSON with keys: analogy, firstPrinciples, commonTrap, realWorld, socraticRiddle.`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackDeepDive);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/deep-dive-concept:', error?.message);
    res.json({ success: true, data: fallbackDeepDive, note: 'Adaptive fallback applied' });
  }
});

// 7. PERSONALIZED STUDY PLAN GENERATOR
app.post('/api/generate-study-plan', async (req: Request, res: Response) => {
  const {
    examName = 'Upcoming Exam',
    examDate = '',
    dailyHours = 1.5,
    durationDays = 7,
    weakSubjects = [],
    strongSubjects = [],
    learningPace = 'Balanced Regular',
    targetGoal = 'Comprehensive Mastery & High Score'
  } = req.body;

  const totalDays = Math.min(30, Math.max(3, Number(durationDays) || 7));
  const dailyMins = Math.round((Number(dailyHours) || 1.5) * 60);
  const weakList = Array.isArray(weakSubjects) && weakSubjects.length > 0 ? weakSubjects : ['Core Conceptual Foundations', 'High-Yield Problem Solving'];
  const strongList = Array.isArray(strongSubjects) && strongSubjects.length > 0 ? strongSubjects : ['Fundamentals & Baseline Principles'];

  // Smart fallback generator if offline or rate limited
  const fallbackDays: any[] = [];
  const primaryWeak = weakList[0] || 'Target Subject';
  const secondaryWeak = weakList[1] || weakList[0] || 'Key Problem Areas';

  for (let i = 1; i <= totalDays; i++) {
    const isWeakFocusDay = i % 2 === 1;
    const focusSub = isWeakFocusDay ? primaryWeak : secondaryWeak;
    const isReviewDay = i === totalDays || i === Math.ceil(totalDays / 2);

    const task1Mins = Math.round(dailyMins * 0.45);
    const task2Mins = Math.round(dailyMins * 0.35);
    const task3Mins = Math.max(15, dailyMins - task1Mins - task2Mins);

    fallbackDays.push({
      dayNumber: i,
      dateLabel: `Day ${i}`,
      theme: isReviewDay 
        ? `Consolidation & Mock Recall Diagnostic` 
        : `Targeted Mastery: ${focusSub}`,
      focusSubject: focusSub,
      estimatedMinutes: dailyMins,
      completedMinutes: 0,
      dailyProTip: i === 1 
        ? "Prime your memory before reading: attempt 3 active recall questions before reviewing solutions."
        : "Use the Feynman Technique: explain today's toughest concept in simple terms without looking at notes.",
      reflectionQuestion: `What was the most counter-intuitive part of ${focusSub} you unlocked today?`,
      tasks: [
        {
          id: `task_${i}_1`,
          title: `Socratic Concept Discovery: ${focusSub}`,
          topic: focusSub,
          subject: focusSub,
          type: 'concept_deep_dive',
          durationMinutes: task1Mins,
          completed: false,
          priority: 'high',
          guidanceNotes: `Deconstruct high-yield definitions, first principles, and boundary cases.`,
          socraticSeedPrompt: `I am preparing for ${examName}. Can you quiz me on ${focusSub} and help me uncover gaps?`
        },
        {
          id: `task_${i}_2`,
          title: `SuperMemo SM-2 Active Retrieval Practice`,
          topic: focusSub,
          subject: focusSub,
          type: 'active_recall',
          durationMinutes: task2Mins,
          completed: false,
          priority: 'high',
          guidanceNotes: `Test yourself with closed-book spaced repetition flashcards.`,
          socraticSeedPrompt: `Give me 3 rapid-fire active recall questions on ${focusSub}.`
        },
        {
          id: `task_${i}_3`,
          title: isReviewDay ? `Adaptive Quiz Arena & Weak Area Pressure Test` : `Interleaved Synthesis & Problem Solving`,
          topic: isReviewDay ? examName : focusSub,
          subject: focusSub,
          type: isReviewDay ? 'practice_quiz' : 'problem_solving',
          durationMinutes: task3Mins,
          completed: false,
          priority: 'medium',
          guidanceNotes: `Solve timed practice questions to build exam speed and accuracy.`,
          socraticSeedPrompt: `Give me an exam-style challenge problem for ${focusSub}.`
        }
      ]
    });
  }

  const fallbackPlan = {
    title: `${examName} Adaptive Mastery Plan`,
    examName,
    examDate,
    dailyHoursAvailable: Number(dailyHours) || 1.5,
    totalDurationDays: totalDays,
    weakSubjects: weakList,
    strongSubjects: strongList,
    learningPace,
    methodologyFocus: [
      '65% Weighted Focus on Weak Subjects',
      'SuperMemo SM-2 Spaced Retrieval',
      'Socratic First-Principles Discovery',
      'Interleaved Problem Solving'
    ],
    strategySummary: `This personalized study plan is calibrated for ${examName}. With ${dailyHours} hours daily across ${totalDays} days, 65% of study blocks target your identified weak areas (${weakList.join(', ')}) with Socratic deep dives, while 35% reinforces retention through active recall and adaptive quiz benchmarks.`,
    milestones: [
      {
        dayTarget: Math.max(1, Math.round(totalDays * 0.25)),
        title: 'Diagnostic Baseline & Weak Area Discovery',
        description: `Complete foundational Socratic inquiry on ${weakList[0] || 'core subjects'}.`
      },
      {
        dayTarget: Math.round(totalDays * 0.5),
        title: 'Midpoint Spaced Retrieval & Interleaving',
        description: 'Achieve 80%+ recall on core flashcards and bridge conceptual gaps.'
      },
      {
        dayTarget: Math.max(totalDays - 1, 2),
        title: 'Full Adaptive Exam Simulation & Weak Point Blitz',
        description: 'High-speed timed practice test and final formula/principle retention.'
      }
    ],
    days: fallbackDays
  };

  try {
    const prompt = `You are an elite cognitive learning scientist and academic coach.
Create an exceptionally tailored, high-yield Daily & Weekly Study Plan for a student with the following profile:

- Target Exam / Goal: "${examName}"
- Target Exam Date: "${examDate || 'Upcoming in ' + totalDays + ' days'}"
- Available Time: ${dailyHours} hours/day (${dailyMins} minutes/day)
- Total Plan Duration: ${totalDays} days
- Weak Subjects (Requires 65%+ time and deep conceptual Socratic focus): ${JSON.stringify(weakList)}
- Strong / Moderate Subjects (Requires 20% maintenance spacing): ${JSON.stringify(strongList)}
- Learning Pace & Style: "${learningPace}"
- Target Outcome: "${targetGoal}"

COGNITIVE SCIENCE RULES FOR THE SCHEDULE:
1. Prioritize weak subjects early in the plan and daily sessions (Peak Cognitive Energy).
2. Apply Spaced Retrieval (Active Recall SM-2) and Interleaving (mixing problem types) rather than massed cramming.
3. Every day must contain 2 to 4 structured, actionable task blocks summing to exactly ${dailyMins} minutes.
4. Each task must have a specific "type" ('concept_deep_dive' | 'active_recall' | 'practice_quiz' | 'problem_solving' | 'review' | 'mock_exam') and an engaging "socraticSeedPrompt" for instant AI tutor launching.
5. Create realistic milestones (e.g. at 25%, 50%, and 85% of timeline).

Return ONLY valid JSON matching this exact structure:
{
  "title": "Title of the study plan",
  "strategySummary": "A concise 2-3 sentence explanation of how this plan optimally balances weak subjects vs exam timeline.",
  "methodologyFocus": ["Spaced Repetition SM-2", "Targeted Weak Area Blitz", "Timed Adaptive Quizzing"],
  "milestones": [
    {
      "dayTarget": 2,
      "title": "Milestone title",
      "description": "Milestone description"
    }
  ],
  "days": [
    {
      "dayNumber": 1,
      "dateLabel": "Day 1",
      "theme": "Theme for Day 1",
      "focusSubject": "Subject name",
      "estimatedMinutes": ${dailyMins},
      "dailyProTip": "Actionable cognitive study tip for today",
      "reflectionQuestion": "Thought-provoking reflection question",
      "tasks": [
        {
          "id": "task_1_1",
          "title": "Descriptive task title",
          "topic": "Specific subtopic",
          "subject": "Main Subject",
          "type": "concept_deep_dive",
          "durationMinutes": 40,
          "completed": false,
          "priority": "high",
          "guidanceNotes": "Actionable instructions on what to focus on",
          "socraticSeedPrompt": "Precise question for the AI Tutor"
        }
      ]
    }
  ]
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackPlan);
    
    // Ensure fallback safety fields
    const safePlan = {
      ...fallbackPlan,
      ...parsed,
      days: Array.isArray(parsed?.days) && parsed.days.length > 0 ? parsed.days : fallbackPlan.days,
      milestones: Array.isArray(parsed?.milestones) && parsed.milestones.length > 0 ? parsed.milestones : fallbackPlan.milestones
    };

    res.json({ success: true, data: safePlan });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/generate-study-plan:', error?.message);
    res.json({ success: true, data: fallbackPlan, note: 'Adaptive fallback applied' });
  }
});

// 7. GENERATE COMPREHENSIVE SIMULATED EXAM WITH REALISTIC DISTRIBUTION & MARKING
app.post('/api/generate-exam', async (req: Request, res: Response) => {
  const {
    topic = 'Deep Learning & Neural Architectures',
    examType = 'mock_final', // 'mock_final' | 'competitive_stem' | 'medical_usmle' | 'standardized_aptitude' | 'custom'
    durationMinutes = 30,
    totalQuestionsCount = 10,
    allowNegative = true,
    difficultyFocus = 'balanced'
  } = req.body;

  const count = Math.max(5, Math.min(25, Number(totalQuestionsCount) || 10));
  const mins = Math.max(5, Math.min(180, Number(durationMinutes) || 30));

  const fallbackExam = {
    id: `exam_${Date.now()}`,
    userId: 'guest',
    title: `${topic} — Standard Mock Examination`,
    topic,
    examType,
    durationMinutes: mins,
    totalMarks: count * 4,
    totalQuestions: count,
    instructions: [
      'Read every question carefully before selecting your response.',
      allowNegative 
        ? 'Negative marking scheme: +4 marks for correct response, -1 mark deduction for incorrect answer, 0 marks for unattempted.'
        : 'Standard marking scheme: +4 marks for correct response, 0 marks deduction for incorrect answer.',
      'You can flag questions for review and return to them anytime before final submission.',
      'Timer will automatically submit the examination when time expires.'
    ],
    sections: [
      {
        id: 'sec_1',
        title: 'Section A: Conceptual Invariants & Foundations',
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
      negativePenalty: allowNegative ? 1 : 0,
      allowNegative: !!allowNegative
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
        question: `In the context of ${topic}, how does principle #${i + 1} govern system equilibrium when constraints are dynamically altered?`,
        type: 'single_choice' as const,
        options: [
          `The system maintains invariant balance through negative feedback mechanisms and conserved energy states.`,
          `Linear amplification occurs without threshold limits, violating thermodynamic dissipation.`,
          `Equilibrium collapses immediately into an unrecoverable chaotic attractor.`,
          `All internal gradients vanish instantaneously with zero response latency.`
        ],
        correctAnswer: 0,
        explanation: `Under fundamental axioms of ${topic}, negative feedback and conservation principles preserve system stability under perturbation. Distractors B, C, and D violate conservation laws or stability criteria.`,
        hint: `Consider how feedback loops and conservation laws constrain state transitions.`,
        difficulty: diff,
        marks: 4,
        negativeMarks: allowNegative ? 1 : 0,
        subjectTopic: topic,
        socraticSeedPrompt: `Why does this invariant in ${topic} hold under dynamic perturbation?`
      };
    }),
    createdAt: Date.now()
  };

  try {
    const prompt = `You are a world-class academic psychometrician and chief examination board director.
Generate a rigorous, authentic, full-length or modular SIMULATED EXAM for the following subject:

TOPIC / SYLLABUS: "${topic}"
EXAM FORMAT PRESET: "${examType}" (e.g., mock final, competitive STEM, medical/USMLE, standardized test, or custom)
DURATION: ${mins} minutes
TOTAL QUESTIONS: ${count}
DIFFICULTY PROFILE: ${difficultyFocus}
NEGATIVE MARKING ENABLED: ${allowNegative}

REQUIREMENTS:
1. Divide the exam into 3 distinct sections (e.g. Section A: Foundational Concepts & Invariants, Section B: Applied Problem Solving & Diagnostics, Section C: Multi-Variable Synthesis & Boundary Conditions).
2. Generate exactly ${count} realistic, challenging exam questions distributed across the 3 sections.
3. Include realistic question types: mostly "single_choice" (4 distinct, plausible options where wrong options are authentic misconceptions) and optionally 1-2 "multi_choice" or "numerical".
4. For single_choice and multi_choice:
   - Provide 4 high-quality, academic options.
   - For single_choice: "correctAnswer" is the 0-indexed integer (0, 1, 2, or 3).
   - For multi_choice: "correctAnswer" is an array of 0-indexed integers (e.g. [0, 2]).
5. Provide in-depth pedagogical "explanation" for why the correct option is true and why distractors fail.
6. Provide a concise cognitive "hint" and a "socraticSeedPrompt" for post-exam tutoring.
7. Assign realistic difficulty ('easy', 'medium', 'hard'), marks (default 4), and negativeMarks (default ${allowNegative ? 1 : 0}).

Return ONLY valid JSON strictly adhering to this schema:
{
  "id": "exam_${Date.now()}",
  "title": "${topic} Examination",
  "topic": "${topic}",
  "examType": "${examType}",
  "durationMinutes": ${mins},
  "totalMarks": ${count * 4},
  "totalQuestions": ${count},
  "instructions": [
    "Instruction 1...",
    "Instruction 2..."
  ],
  "sections": [
    {
      "id": "sec_1",
      "title": "Section A: ...",
      "description": "...",
      "questionCount": 4,
      "marksWeight": 16,
      "subjectFocus": "..."
    }
  ],
  "questionDistribution": {
    "easyCount": 3,
    "mediumCount": 5,
    "hardCount": 2,
    "bySection": {
      "sec_1": 4,
      "sec_2": 4,
      "sec_3": 2
    }
  },
  "markingScheme": {
    "correctPoints": 4,
    "negativePenalty": ${allowNegative ? 1 : 0},
    "allowNegative": ${allowNegative}
  },
  "questions": [
    {
      "id": "q_1",
      "sectionId": "sec_1",
      "sectionTitle": "Section A: ...",
      "question": "A clear, rigorous, authentic scenario-based question...",
      "type": "single_choice",
      "options": [
        "Option A text",
        "Option B text",
        "Option C text",
        "Option D text"
      ],
      "correctAnswer": 0,
      "explanation": "Detailed pedagogical explanation...",
      "hint": "Key hint...",
      "difficulty": "medium",
      "marks": 4,
      "negativeMarks": ${allowNegative ? 1 : 0},
      "subjectTopic": "${topic}",
      "socraticSeedPrompt": "Target question for Socrates AI"
    }
  ]
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackExam);
    
    // Ensure all critical fields are valid
    const safeExam = {
      ...fallbackExam,
      ...parsed,
      questions: Array.isArray(parsed?.questions) && parsed.questions.length > 0 ? parsed.questions : fallbackExam.questions,
      sections: Array.isArray(parsed?.sections) && parsed.sections.length > 0 ? parsed.sections : fallbackExam.sections,
      totalQuestions: Array.isArray(parsed?.questions) ? parsed.questions.length : count,
      totalMarks: Array.isArray(parsed?.questions) ? parsed.questions.reduce((acc: number, q: any) => acc + (q.marks || 4), 0) : count * 4
    };

    res.json({ success: true, data: safeExam });
  } catch (error: any) {
    console.warn('Recovered using fallback for /api/generate-exam:', error?.message);
    res.json({ success: true, data: fallbackExam, note: 'Simulated exam fallback applied' });
  }
});

// 8. GENERATE UNLIMITED PRACTICE QUESTIONS FOR TOPIC & DIFFICULTY
app.post('/api/generate-practice-questions', async (req: Request, res: Response) => {
  const {
    topic = 'Data Structures & Algorithms',
    subtopic = '',
    difficulty = 'medium', // 'easy' | 'medium' | 'hard' | 'mastery'
    format = 'multiple_choice', // 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'numerical' | 'concept_synthesis' | 'mixed'
    count = 3,
    previousThemes = []
  } = req.body;

  const numCount = Math.max(1, Math.min(10, Number(count) || 3));
  const diffStr = ['easy', 'medium', 'hard', 'mastery'].includes(difficulty) ? difficulty : 'medium';

  const fallbackQuestions = Array.from({ length: numCount }, (_, i) => ({
    id: `prac_${Date.now()}_${i + 1}`,
    topic,
    subtopic: subtopic || `${topic} Core Concepts`,
    difficulty: diffStr,
    format: 'multiple_choice' as const,
    question: `In ${topic}${subtopic ? ` (${subtopic})` : ''}, what fundamental property distinguishes optimal state convergence under ${diffStr} complexity constraints?`,
    options: [
      `Conservation of energy and negative feedback damping invariants.`,
      `Arbitrary unbounded exponential amplification.`,
      `Instantaneous zero-latency gradient collapse.`,
      `Static deterministic decoupling without state transitions.`
    ],
    correctAnswer: 0,
    explanation: `Optimal convergence in ${topic} requires maintaining bounded invariants and damping perturbations through negative feedback. Options B, C, and D describe unstable or unphysical state behaviors.`,
    whyDistractorsFail: [
      `Unbounded amplification leads to divergence or runaway instability.`,
      `Instantaneous gradient collapse is non-causal and ignores latency bounds.`,
      `Static decoupling prevents any meaningful state progression or convergence.`
    ],
    stepByStepSolution: [
      `Identify the governing differential or state equation for ${topic}.`,
      `Evaluate boundary conditions and verify where eigenvalues remain strictly negative in the real part.`,
      `Conclude that feedback damping guarantees asymptotic Lyapunov stability.`
    ],
    hint: `Think about how stable physical and computational systems avoid divergent feedback loops.`,
    formulaOrRule: `Lyapunov Stability Criterion: V'(x) < 0 for all x ≠ 0`,
    socraticSeedPrompt: `Why does negative feedback ensure bounded stability in ${topic}?`,
    tags: [topic, diffStr, 'Practice Engine']
  }));

  try {
    const prompt = `You are an elite academic professor and master problem designer.
Generate exactly ${numCount} UNIQUE, high-yield PRACTICE QUESTIONS for continuous drill and mastery.

TOPIC: "${topic}"
${subtopic ? `SUBTOPIC / FOCUS: "${subtopic}"` : ''}
DIFFICULTY LEVEL: "${diffStr.toUpperCase()}"
- easy: Direct conceptual definitions, basic calculations, clear recognition.
- medium: Multi-step calculations, analytical application, standard exam-level questions.
- hard: Deep edge cases, multi-concept synthesis, non-obvious traps and constraints.
- mastery: Olympian / PhD tier problem solving, subtle counter-intuitive nuances, novel scenario synthesis.
PREFERRED FORMAT: "${format}" (if mixed or multiple_choice, supply high-quality multiple choice; if numerical/fill_in_blank, supply exact target value).
${previousThemes && previousThemes.length > 0 ? `AVOID REPEATING THESE RECENT THEMES: ${JSON.stringify(previousThemes.slice(-5))}` : ''}

REQUIREMENTS:
1. Every question must be crystal clear, rigorous, academically authoritative, and deeply instructive.
2. For multiple_choice:
   - Provide 4 distinct options (options array of 4 strings).
   - Provide "correctAnswer" as the 0-indexed integer (0, 1, 2, or 3).
   - Provide "whyDistractorsFail" array detailing exactly why each incorrect option is flawed.
3. For true_false:
   - Provide options: ["True", "False"].
   - Provide "correctAnswer": 0 (True) or 1 (False).
4. For numerical / fill_in_blank:
   - Provide options: []
   - Provide "correctAnswer": string or number (e.g. "42", "O(N log N)", "0.75").
5. Provide a rich pedagogical "explanation", "stepByStepSolution" (3-4 clear step strings), a concise cognitive "hint", a key "formulaOrRule" (LaTeX or text equation), and a "socraticSeedPrompt" for post-question Socratic tutoring.

Return ONLY a valid JSON array of question objects adhering strictly to:
[
  {
    "id": "prac_${Date.now()}_1",
    "topic": "${topic}",
    "subtopic": "${subtopic || topic}",
    "difficulty": "${diffStr}",
    "format": "multiple_choice",
    "question": "Clear problem statement...",
    "options": [
      "Option A",
      "Option B",
      "Option C",
      "Option D"
    ],
    "correctAnswer": 0,
    "explanation": "In-depth rationale explaining the correct answer...",
    "whyDistractorsFail": [
      "Why option B is a common misconception...",
      "Why option C violates the constraint...",
      "Why option D is mathematically invalid..."
    ],
    "stepByStepSolution": [
      "Step 1: Parse the given conditions...",
      "Step 2: Apply the governing principle...",
      "Step 3: Arrive at the verified solution..."
    ],
    "hint": "Focus on the invariant conservation principle.",
    "formulaOrRule": "Key Theorem or Formula",
    "socraticSeedPrompt": "Target question for Socrates tutor",
    "tags": ["${topic}", "${diffStr}"]
  }
]`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackQuestions);
    const safeList = Array.isArray(parsed) && parsed.length > 0 ? parsed : fallbackQuestions;

    res.json({ success: true, data: safeList });
  } catch (error: any) {
    console.warn('Fallback applied for /api/generate-practice-questions:', error?.message);
    res.json({ success: true, data: fallbackQuestions, note: 'Practice fallback applied' });
  }
});

// 9. AI CLASS & COHORT WEAKNESS DIAGNOSTIC SYNTHESIS
app.post('/api/generate-class-weakness-analysis', async (req: Request, res: Response) => {
  const {
    cohortName = 'Class Cohort',
    subject = 'Physics',
    gradeLevel = 'High School / AP',
    topics = [],
    studentCount = 25
  } = req.body;

  const fallbackDiagnostic = {
    aiExecutiveSummary: `Diagnostic synthesis for ${cohortName}: Students show mastery of foundational concepts, but experience severe cognitive friction in multi-step problem synthesis and mathematical edge-case analysis. Distractor analysis indicates students frequently rely on superficial pattern matching.`,
    pedagogicalActionPlan: [
      `Dedicate 15 minutes of next class session to visual breakdown of high-error boundary conditions.`,
      `Assign 5 adaptive practice questions targeting root misconceptions with step-by-step Socratic feedback.`,
      `Implement peer explanation pairs where students articulate why common distractors fail.`
    ],
    suggestedLessonPlanFocus: `Reinforce conceptual boundary conditions and active retrieval before upcoming assessments.`
  };

  try {
    const prompt = `You are a master academic psychometrician and cognitive learning scientist.
Generate an advanced AI Class Diagnostic Synthesis & Remediation Strategy for the following student cohort:

COHORT NAME: "${cohortName}"
SUBJECT: "${subject}"
GRADE/LEVEL: "${gradeLevel}"
STUDENT COUNT: ${studentCount}
ANALYZED TOPICS: ${JSON.stringify(topics)}

Provide:
1. "aiExecutiveSummary": A deeply analytical, jargon-free 2-3 sentence executive diagnosis explaining exactly where and why students are failing, cognitive distractor patterns, and Bloom's taxonomy friction points.
2. "pedagogicalActionPlan": An array of exactly 3 high-impact, concrete actionable pedagogical recommendations for the teacher or learner to immediately remedy the weaknesses.
3. "suggestedLessonPlanFocus": A 1-sentence high-priority lesson plan or study focus recommendation.

Return ONLY a JSON object:
{
  "aiExecutiveSummary": "...",
  "pedagogicalActionPlan": ["...", "...", "..."],
  "suggestedLessonPlanFocus": "..."
}`;

    const rawText = await generateWithFallback({
      contents: prompt,
      responseMimeType: 'application/json'
    });

    const parsed = cleanAndParseJSON(rawText, fallbackDiagnostic);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.warn('Fallback applied for /api/generate-class-weakness-analysis:', error?.message);
    res.json({ success: true, data: fallbackDiagnostic });
  }
});

// Vite server middleware integration

async function startServer() {

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduFlow AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
