import React, { useState, useEffect, useRef } from 'react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { 
  Sparkles, 
  Send, 
  Lightbulb, 
  Compass, 
  BookOpen, 
  HelpCircle, 
  Volume2, 
  Mic, 
  MicOff, 
  Plus, 
  Check, 
  RotateCcw,
  ArrowRight,
  Brain,
  Zap,
  Copy,
  Code,
  Layers,
  Sliders,
  MessageSquare,
  Flame,
  FileText,
  Paperclip,
  Image as ImageIcon,
  FileCode,
  FileCheck,
  X,
  UploadCloud,
  Eye,
  File
} from 'lucide-react';
import { SocraticMessage, SocraticSession, Flashcard, UserProfile, UploadedAttachment } from '../types';
import { aiService, SocraticResponseData } from '../services/aiService';
import { storageService } from '../services/storageService';
import { sound } from '../utils/sound';
import { readFileAttachment, formatBytes } from '../utils/fileUploadHelper';

interface SocraticTutorProps {
  profile: UserProfile | null;
  onAwardXP: (amount: number, minutes?: number) => void;
  onCardAdded?: (card: Flashcard) => void;
  initialTopic?: string;
}

const STARTER_PROMPTS = [
  {
    title: 'Explain Quantum Computing',
    category: 'Physics & Computing',
    prompt: 'Explain Quantum Superposition and Entanglement in simple, intuitive terms with a real-world analogy.',
    icon: '⚛️'
  },
  {
    title: 'Python Binary Search & Complexity',
    category: 'Computer Science',
    prompt: 'Show me how to implement Binary Search in Python step-by-step, and explain its O(log n) time complexity.',
    icon: '💻'
  },
  {
    title: 'How Neural Networks Learn',
    category: 'Artificial Intelligence',
    prompt: 'How does backpropagation and gradient descent work in deep learning? Break it down clearly.',
    icon: '🧠'
  },
  {
    title: 'Derive the Quadratic Formula',
    category: 'Mathematics',
    prompt: 'Derive the quadratic formula step-by-step by completing the square on ax² + bx + c = 0.',
    icon: '📐'
  },
  {
    title: 'Spaced Repetition & SM-2 Algorithm',
    category: 'Cognitive Science',
    prompt: 'How does the SuperMemo SM-2 spaced repetition algorithm calculate review intervals and ease factors?',
    icon: '⚡'
  },
  {
    title: 'CRISPR Gene Editing Mechanism',
    category: 'Biology & Medicine',
    prompt: 'How does CRISPR-Cas9 locate target DNA sequences and perform precise genetic edits?',
    icon: '🧬'
  },
];

const TUTOR_PERSONAS = [
  { id: 'Comprehensive Explainer', name: 'Comprehensive Explainer', desc: 'Clear, structured, in-depth breakdowns with analogies & examples' },
  { id: 'Step-by-Step Teacher', name: 'Step-by-Step Teacher', desc: 'Guided walkthrough with derivations and practice checkpoints' },
  { id: 'Code & Technical Mentor', name: 'Code & Technical Mentor', desc: 'Syntax-focused, architecture patterns, and optimization' },
  { id: 'Direct & Concise', name: 'Direct & Concise', desc: 'Fast, to-the-point answers without extra fluff' },
];

export const SocraticTutor: React.FC<SocraticTutorProps> = ({
  profile,
  onAwardXP,
  onCardAdded,
  initialTopic,
}) => {
  const [topic, setTopic] = useState(initialTopic || 'General Knowledge & Science');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [persona, setPersona] = useState<string>('Comprehensive Explainer');
  const [messages, setMessages] = useState<SocraticMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeHintTier, setActiveHintTier] = useState<number>(0);
  const [currentMeta, setCurrentMeta] = useState<SocraticResponseData | null>(null);
  
  // File Upload & Attachment State
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [selectedAttachmentModal, setSelectedAttachmentModal] = useState<UploadedAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clipboard copy state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Concept Breakdown Modal
  const [deepDiveData, setDeepDiveData] = useState<any>(null);
  const [isDeepDiveLoading, setIsDeepDiveLoading] = useState(false);
  const [showDeepDiveModal, setShowDeepDiveModal] = useState(false);

  // Flashcard added toast feedback
  const [savedCardSuccess, setSavedCardSuccess] = useState<string | null>(null);

  // Voice recording / speech synthesis
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Handle external topic navigation if requested
  useEffect(() => {
    if (initialTopic && initialTopic !== topic) {
      setTopic(initialTopic);
      handleSendMessage(`Can you explain ${initialTopic} thoroughly with key concepts, examples, and practical insights?`);
    }
  }, [initialTopic]);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Start fresh new chat
  const handleNewChat = () => {
    sound.playClick();
    setMessages([]);
    setCurrentMeta(null);
    setActiveHintTier(0);
    setInputText('');
    setAttachments([]);
    setTopic('General Knowledge & Science');
  };

  // Process and add files
  const processFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setIsProcessingFiles(true);
    sound.playClick();

    const newAttachments: UploadedAttachment[] = [];
    const fileArray = Array.from(files);

    for (const file of fileArray) {
      try {
        const att = await readFileAttachment(file);
        newAttachments.push(att);
      } catch (err) {
        console.error('Failed to read file:', file.name, err);
      }
    }

    setAttachments(prev => [...prev, ...newAttachments]);
    setIsProcessingFiles(false);
    sound.playSuccess();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveAttachment = (id: string) => {
    sound.playClick();
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set dragging false if we leave the container
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(e.dataTransfer.files);
    }
  };

  // Clipboard paste handler (e.g. pasted screenshots or copied text files)
  const handlePaste = async (e: React.ClipboardEvent) => {
    if (e.clipboardData.files && e.clipboardData.files.length > 0) {
      e.preventDefault();
      await processFiles(e.clipboardData.files);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend !== undefined ? textToSend : inputText;
    const currentAttachments = [...attachments];

    // Must have either text or attachments
    if ((!text.trim() && currentAttachments.length === 0) || isLoading) return;

    sound.playClick();
    const effectiveText = text.trim() || (currentAttachments.length > 0 
      ? 'Please analyze and explain the attached file(s) step-by-step, highlighting key concepts, problem solutions, and practical insights.' 
      : '');

    const userMsg: SocraticMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: effectiveText,
      timestamp: Date.now(),
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputText('');
    setAttachments([]);
    setIsLoading(true);
    setActiveHintTier(0);

    try {
      const formattedHistory = newHistory.map(m => ({ role: m.role, content: m.content }));
      const activeTopic = topic === 'General Knowledge & Science' ? effectiveText.slice(0, 40) : topic;
      const res = await aiService.socraticChat(
        activeTopic,
        formattedHistory,
        difficulty,
        persona,
        undefined,
        currentAttachments.length > 0 ? currentAttachments : undefined
      );
      
      sound.playSocraticInsight();
      const assistantMsg: SocraticMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: res.content,
        timestamp: Date.now(),
        pedagogicalMeta: {
          conceptIdentified: res.conceptIdentified || activeTopic,
          guidingQuestions: res.guidingQuestions,
          hints: res.hints,
          understandingRating: res.understandingRating || 8,
          bloomsLevel: res.bloomsLevel || 'Understand',
          encouragement: res.encouragement,
        }
      };

      setMessages([...newHistory, assistantMsg]);
      setCurrentMeta(res);
      if (res.conceptIdentified) {
        setTopic(res.conceptIdentified);
      }
      onAwardXP(20, 3);

      // Save session to history
      if (profile?.uid) {
        const session: SocraticSession = {
          id: `session_${Date.now()}`,
          userId: profile.uid,
          topic: res.conceptIdentified || activeTopic,
          difficulty,
          messages: [...newHistory, assistantMsg],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          masteryScore: (res.understandingRating || 8) * 10,
          summaryKeyTakeaways: res.guidingQuestions || [],
        };
        await storageService.saveSocraticSession(session);
      }
    } catch (err) {
      console.error('Error sending message:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Copy message to clipboard
  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    sound.playSuccess();
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Convert key insight to Spaced Repetition card
  const handleSaveAsFlashcard = async (concept: string, explanation: string) => {
    if (!profile?.uid) return;
    sound.playSuccess();
    const newCard: Flashcard = {
      id: `card_${Date.now()}`,
      userId: profile.uid,
      topic: concept || topic,
      front: `Key Concept: What is the core principle of ${concept || topic}?`,
      back: explanation.length > 280 ? explanation.substring(0, 280) + '...' : explanation,
      keyConcept: concept || topic,
      hint: 'Recall the AI Tutor explanation and mechanism.',
      interval: 1,
      repetition: 0,
      easeFactor: 2.5,
      dueDate: new Date().toISOString().split('T')[0],
      history: [],
    };

    await storageService.saveFlashcard(newCard);
    if (onCardAdded) onCardAdded(newCard);
    setSavedCardSuccess(concept || topic);
    setTimeout(() => setSavedCardSuccess(null), 3000);
    onAwardXP(15, 1);
  };

  // Deep dive mental model popup
  const handleOpenDeepDive = async () => {
    setShowDeepDiveModal(true);
    setIsDeepDiveLoading(true);
    sound.playClick();
    try {
      const data = await aiService.deepDiveConcept(currentMeta?.conceptIdentified || topic, difficulty);
      setDeepDiveData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeepDiveLoading(false);
    }
  };

  // Speech to Text (Web Speech API)
  const toggleVoiceRecording = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Speech recognition is not supported in this browser. Please type your message.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText(prev => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    }
  };

  // Text to Speech
  const speakMessage = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const cleanText = text.replace(/[*_#`[\]()]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Handle keyboard shortcut (Enter to send, Shift+Enter for newline)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Header & Chat Control Bar */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-5 sm:p-6 relative overflow-hidden backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Title & Status */}
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-inner">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                <h1 className="text-xl font-bold text-white tracking-tight">AI Tutor Chatbot</h1>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  Ready
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Ask anything! Explanations, code, math derivations, conceptual debugging, or exam practice.
              </p>
            </div>
          </div>

          {/* Quick Settings: Persona, Level & Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Persona Selector */}
            <select
              id="ai-tutor-persona-select"
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              className="bg-slate-900/80 border border-white/10 text-xs text-slate-200 rounded-xl px-3 py-2 focus:border-cyan-500/50 outline-none cursor-pointer"
            >
              {TUTOR_PERSONAS.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>

            {/* Difficulty Level */}
            <select
              id="ai-tutor-difficulty-select"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as any)}
              className="bg-slate-900/80 border border-white/10 text-xs text-slate-200 rounded-xl px-3 py-2 focus:border-cyan-500/50 outline-none cursor-pointer"
            >
              <option value="Beginner">Beginner (Simple & Intuitive)</option>
              <option value="Intermediate">Intermediate (Comprehensive)</option>
              <option value="Advanced">Advanced (Deep Technical)</option>
            </select>

            {/* Mental Model Modal */}
            <button
              id="ai-tutor-mental-model-btn"
              onClick={handleOpenDeepDive}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-xs font-semibold text-cyan-300 transition-colors shadow-sm cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Mental Model</span>
            </button>

            {/* New Chat Button */}
            <button
              onClick={handleNewChat}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
              title="Clear conversation and start fresh"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-300" />
              <span>New Chat</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Chat Canvas (Split with Learning Side Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Cols: Interactive Chatbot Canvas */}
        <div 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onPaste={handlePaste}
          className="lg:col-span-8 flex flex-col bg-white/[0.03] border border-white/10 rounded-3xl shadow-2xl relative overflow-hidden min-h-[620px] max-h-[780px] backdrop-blur-xl transition-all"
        >
          {/* Drag & Drop Visual Glow Overlay */}
          {isDragging && (
            <div className="absolute inset-0 z-30 bg-slate-950/90 border-2 border-dashed border-cyan-400 rounded-3xl flex flex-col items-center justify-center p-6 text-center backdrop-blur-md animate-fadeIn pointer-events-none">
              <div className="w-16 h-16 rounded-3xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center mb-3 border border-cyan-400/50 animate-bounce shadow-xl shadow-cyan-500/20">
                <UploadCloud className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-extrabold text-white mb-1">
                Drop your files to analyze
              </h3>
              <p className="text-xs text-cyan-200/90 max-w-sm leading-relaxed">
                Release homework images, diagrams, code scripts (<span className="text-cyan-300 font-mono">.py, .ts, .cpp</span>), PDF notes, or text files for instant AI tutoring.
              </p>
            </div>
          )}

          {/* Chat Stream Header */}
          <div className="px-6 py-3.5 border-b border-white/5 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                {topic}
              </span>
            </div>
            <div className="flex items-center space-x-3 text-[11px] font-mono text-slate-400">
              <span>Persona: <strong className="text-cyan-300">{persona}</strong></span>
              <span className="text-slate-600">•</span>
              <span>Level: <strong className="text-cyan-300">{difficulty}</strong></span>
            </div>
          </div>

          {/* Chat Messages Stream */}
          <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-6">
            {/* Empty State / Welcome Screen */}
            {messages.length === 0 && (
              <div className="py-8 px-4 flex flex-col items-center justify-center text-center space-y-6 animate-fadeIn">
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shadow-xl shadow-cyan-500/10">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div className="max-w-md space-y-2">
                  <h2 className="text-xl font-extrabold text-white tracking-tight">
                    How can I help you learn today?
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Ask any question, drop homework screenshots or code files to analyze, request step-by-step math derivations, or click a starter topic:
                  </p>
                </div>

                {/* File Drop & Upload Accelerator Card */}
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full max-w-2xl p-4 rounded-2xl bg-cyan-950/20 hover:bg-cyan-900/30 border border-cyan-500/30 border-dashed hover:border-cyan-400 flex items-center justify-between cursor-pointer transition-all group"
                >
                  <div className="flex items-center space-x-3 text-left">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center border border-cyan-500/30 group-hover:scale-105 transition-transform">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-200 group-hover:text-cyan-300 transition-colors flex items-center gap-1.5">
                        <span>Drop or Upload Files for Tutoring</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono font-normal">Images, PDFs, Code</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Drag homework screenshots, diagrams, PDFs, Python, C++, or TS scripts directly into this window
                      </p>
                    </div>
                  </div>
                  <button 
                    type="button"
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 text-xs font-bold transition-colors shrink-0"
                  >
                    Select File
                  </button>
                </div>

                {/* Starter Prompts Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl text-left pt-2">
                  {STARTER_PROMPTS.map((sp, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setTopic(sp.title);
                        handleSendMessage(sp.prompt);
                      }}
                      className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-cyan-500/40 transition-all text-left group flex flex-col justify-between cursor-pointer"
                    >
                      <div className="flex items-center space-x-2">
                        <span className="text-lg">{sp.icon}</span>
                        <h4 className="text-xs font-bold text-slate-200 group-hover:text-cyan-300 transition-colors">
                          {sp.title}
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                        {sp.prompt}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between text-[10px] text-cyan-400 font-semibold">
                        <span>{sp.category}</span>
                        <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Message History */}
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id || idx}
                  className={`flex gap-3.5 ${isUser ? 'flex-row-reverse' : 'flex-row'} animate-fadeIn`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold shadow-md ${
                      isUser
                        ? 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-400'
                        : 'bg-blue-600/20 border border-blue-500/40 text-blue-300'
                    }`}
                  >
                    {isUser ? 'YOU' : 'AI'}
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={`rounded-2xl p-5 max-w-[85%] sm:max-w-[82%] leading-relaxed transition-all space-y-3 ${
                      isUser
                        ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-50 rounded-tr-none shadow-md'
                        : 'bg-slate-900/90 border border-white/10 text-slate-100 rounded-tl-none shadow-md'
                    }`}
                  >
                    {/* Header for assistant message */}
                    {!isUser && (
                      <div className="flex items-center justify-between pb-2.5 border-b border-white/5 text-xs">
                        <span className="font-semibold text-cyan-400 flex items-center space-x-1.5">
                          <span>AI Tutor</span>
                          {msg.pedagogicalMeta?.bloomsLevel && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono">
                              Bloom: {msg.pedagogicalMeta.bloomsLevel}
                            </span>
                          )}
                        </span>
                        
                        {/* Tool Actions: Copy, Read Aloud, Save Card */}
                        <div className="flex items-center space-x-1.5">
                          <button
                            onClick={() => handleCopyMessage(msg.id, msg.content)}
                            title="Copy response"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-slate-400 hover:text-cyan-300" />
                            )}
                          </button>

                          <button
                            onClick={() => speakMessage(msg.content)}
                            title="Read Aloud"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                          </button>

                          <button
                            onClick={() => handleSaveAsFlashcard(msg.pedagogicalMeta?.conceptIdentified || topic, msg.content)}
                            title="Save key insight to Active Recall Deck"
                            className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-cyan-300 text-[10px] font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Save Card</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Render User Attached Files (if any) */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="space-y-2 pb-2">
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments.map((att) => {
                            const isImg = att.category === 'image';
                            const isCode = att.category === 'code';
                            return (
                              <div
                                key={att.id}
                                onClick={() => setSelectedAttachmentModal(att)}
                                className={`rounded-xl border transition-all cursor-pointer overflow-hidden group ${
                                  isImg
                                    ? 'bg-black/40 border-white/15 hover:border-cyan-400/60 max-w-xs'
                                    : 'bg-slate-950/80 border-white/10 hover:border-cyan-400/50 p-2.5 flex items-center space-x-2.5 text-xs'
                                }`}
                              >
                                {isImg ? (
                                  <div className="relative">
                                    <img
                                      src={att.previewUrl}
                                      alt={att.name}
                                      className="max-h-36 w-auto object-cover rounded-lg group-hover:scale-102 transition-transform"
                                      referrerPolicy="no-referrer"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2 opacity-90">
                                      <div className="flex items-center justify-between w-full text-[10px] text-white">
                                        <span className="truncate max-w-[120px] font-mono">{att.name}</span>
                                        <Eye className="w-3 h-3 text-cyan-300" />
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0 border border-cyan-500/30">
                                      {isCode ? <FileCode className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                                    </div>
                                    <div className="min-w-0 pr-2">
                                      <div className="font-semibold text-slate-200 text-[11px] truncate group-hover:text-cyan-300 transition-colors">
                                        {att.name}
                                      </div>
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        {formatBytes(att.size)} {att.lineCount ? `• ${att.lineCount} lines` : ''}
                                      </div>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Markdown Body */}
                    <div className="text-slate-200 leading-relaxed font-sans">
                      <MarkdownRenderer content={msg.content} />
                    </div>

                    {/* Encouragement Footer */}
                    {!isUser && msg.pedagogicalMeta?.encouragement && (
                      <div className="mt-3.5 pt-2.5 border-t border-white/5 text-[11px] text-cyan-200/80 italic flex items-center space-x-1.5">
                        <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                        <span>{msg.pedagogicalMeta.encouragement}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex gap-3.5 animate-fadeIn">
                <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-300 shrink-0 text-xs font-bold">
                  AI
                </div>
                <div className="bg-slate-900/90 border border-white/10 rounded-2xl rounded-tl-none p-4 text-xs text-slate-300 flex items-center space-x-3 shadow-md">
                  <div className="flex space-x-1.5">
                    <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"></span>
                  </div>
                  <span>AI Tutor is analyzing your query & attachments...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Flashcard Saved Notification Banner */}
          {savedCardSuccess && (
            <div className="mx-6 mb-2 p-2.5 bg-emerald-950/90 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center justify-between animate-fadeIn">
              <span className="flex items-center space-x-1.5">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Saved key takeaway for "<strong>{savedCardSuccess}</strong>" to your Active Recall deck! (+15 XP)</span>
              </span>
            </div>
          )}

          {/* Clickable Follow-up Exploration Chips */}
          {currentMeta?.guidingQuestions && currentMeta.guidingQuestions.length > 0 && !isLoading && (
            <div className="px-6 py-2.5 bg-slate-950/80 border-t border-white/5 flex items-center space-x-2 overflow-x-auto scrollbar-thin">
              <span className="text-[11px] font-semibold text-cyan-400 whitespace-nowrap flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-cyan-400" />
                Explore Next:
              </span>
              {currentMeta.guidingQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => handleSendMessage(q)}
                  className="px-3 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-cyan-200/90 hover:text-white whitespace-nowrap flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3 text-cyan-400" />
                  <span>{q}</span>
                </button>
              ))}
            </div>
          )}

          {/* Quick Prompt Accelerators */}
          {!isLoading && messages.length > 0 && (
            <div className="px-6 py-2 bg-slate-950/60 border-t border-white/5 flex items-center space-x-2 overflow-x-auto scrollbar-thin">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 whitespace-nowrap">
                Quick Actions:
              </span>
              {[
                { label: 'Explain with an Analogy 💡', text: 'Can you give me a vivid, intuitive real-world analogy to picture this concept?' },
                { label: 'Show Code Example 💻', text: 'Can you write a clean, well-commented code snippet demonstrating this in practice?' },
                { label: 'Give a Practice Quiz 🎯', text: 'Can you quiz me with 2 challenging questions on this topic to test my understanding?' },
                { label: 'Summarize Key Takeaways 📝', text: 'Please summarize the top 3 core takeaways and key formulas/rules in bullet points.' },
                { label: 'Simplify for a Beginner 👶', text: 'Can you simplify this explanation so a complete beginner can understand it easily?' },
              ].map((qp, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(qp.text)}
                  className="px-2.5 py-1 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/20 text-[11px] text-cyan-300 hover:text-cyan-100 whitespace-nowrap flex items-center space-x-1 transition-all cursor-pointer"
                >
                  <span>{qp.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Staged Attachments Preview Bar */}
          {attachments.length > 0 && (
            <div className="px-4 py-2.5 bg-slate-950/90 border-t border-cyan-500/20 flex items-center space-x-2 overflow-x-auto scrollbar-thin">
              <span className="text-[10px] uppercase font-bold tracking-wider text-cyan-400 shrink-0 flex items-center gap-1">
                <Paperclip className="w-3 h-3" />
                Attached ({attachments.length}):
              </span>
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center space-x-2 bg-slate-900/90 border border-cyan-500/30 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 shrink-0 animate-fadeIn"
                >
                  {att.category === 'image' && att.previewUrl ? (
                    <img 
                      src={att.previewUrl} 
                      alt={att.name} 
                      className="w-5 h-5 rounded object-cover border border-white/10" 
                      referrerPolicy="no-referrer"
                    />
                  ) : att.category === 'code' ? (
                    <FileCode className="w-4 h-4 text-cyan-400 shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                  )}
                  <span className="max-w-[130px] truncate text-[11px] font-medium">{att.name}</span>
                  <span className="text-[9px] text-slate-400 font-mono">({formatBytes(att.size)})</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="text-slate-400 hover:text-rose-400 transition-colors p-0.5 rounded-full hover:bg-white/10 cursor-pointer"
                    title="Remove file"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 text-[10px] font-semibold border border-white/10 shrink-0 cursor-pointer"
              >
                + Add More
              </button>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            multiple
            accept="image/*,.pdf,.txt,.md,.py,.ts,.js,.tsx,.jsx,.cpp,.c,.java,.cs,.rs,.go,.html,.css,.json,.csv,.sql"
            className="hidden"
          />

          {/* Chat Input Box */}
          <div className="p-4 sm:p-5 bg-slate-950/90 border-t border-white/5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-end space-x-2.5 sm:space-x-3"
            >
              {/* File Upload Attachment Button */}
              <button
                type="button"
                id="ai-tutor-file-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading || isProcessingFiles}
                className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-cyan-400 hover:text-cyan-300 border border-white/10 hover:border-cyan-500/30 transition-all shrink-0 cursor-pointer relative"
                title="Upload image, code, or document file (or drag & drop)"
              >
                <Paperclip className="w-5 h-5" />
                {isProcessingFiles && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-cyan-400 rounded-full animate-ping" />
                )}
              </button>

              {/* Voice Speech-to-Text Button */}
              <button
                type="button"
                onClick={toggleVoiceRecording}
                disabled={isLoading}
                className={`p-3 rounded-2xl border transition-all shrink-0 cursor-pointer ${
                  isListening
                    ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-white/5 text-slate-400 border-white/10 hover:text-white hover:bg-white/10'
                }`}
                title={isListening ? 'Listening... click to stop' : 'Ask with Voice (Speech to Text)'}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-cyan-400" />}
              </button>

              {/* Text Input Area */}
              <div className="flex-1 relative">
                <textarea
                  ref={inputRef}
                  id="ai-tutor-chat-input"
                  rows={2}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    attachments.length > 0
                      ? `Ask questions about your ${attachments.length} attached file(s)... (or press Send directly)`
                      : "Ask anything, paste code, or drop homework files/screenshots here..."
                  }
                  disabled={isLoading}
                  className="w-full bg-slate-900/60 border border-white/10 rounded-2xl py-3 px-4 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 transition-colors resize-none"
                />
              </div>

              {/* Send Button */}
              <button
                type="submit"
                id="ai-tutor-send-btn"
                disabled={(!inputText.trim() && attachments.length === 0) || isLoading || isProcessingFiles}
                className="px-5 py-3.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold text-sm flex items-center space-x-2 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer shrink-0"
              >
                <span>Send</span>
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <span>Press <strong className="text-slate-400">Enter</strong> to send • <strong className="text-slate-400">Shift + Enter</strong> for newline</span>
                <span className="hidden sm:inline text-slate-600">•</span>
                <span className="hidden sm:inline text-cyan-400/80">Drag & drop files supported</span>
              </span>
              <span>Powered by Gemini 2.5 Flash</span>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Learning Analytics & Interactive Toolset */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Cognitive Mastery Hero Card */}
          <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-indigo-800 rounded-3xl p-6 shadow-xl shadow-blue-900/20 text-white relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold text-base flex items-center space-x-2">
                <Brain className="w-4 h-4 text-cyan-300" />
                <span>Learning Analytics</span>
              </h3>
              <span className="text-xs font-mono font-bold bg-white/20 px-2.5 py-0.5 rounded-full">
                {currentMeta?.understandingRating || 8}/10
              </span>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end mb-1">
                <span className="text-blue-100 text-xs">Understanding Depth</span>
                <span className="text-white font-bold font-mono text-xs">
                  {((currentMeta?.understandingRating || 8) * 10)}%
                </span>
              </div>

              <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-cyan-300 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.8)] transition-all duration-700" 
                  style={{ width: `${((currentMeta?.understandingRating || 8) * 10)}%` }} 
                />
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
                  <div className="text-lg font-bold text-white">
                    {messages.filter(m => m.role === 'assistant').length}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-blue-100">Responses</div>
                </div>

                <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
                  <div className="text-lg font-bold text-white">
                    {profile?.xp || 150}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-blue-100">Scholar XP</div>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Tier Key Insights & Takeaways Ladder */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center space-x-1.5">
                <Lightbulb className="w-4 h-4" />
                <span>Key Takeaways & Tips</span>
              </span>
              <span className="text-[10px] bg-slate-800 text-cyan-300 px-2 py-0.5 rounded border border-white/5 font-mono">
                {currentMeta?.bloomsLevel || 'Understand'}
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Core takeaways & cognitive principles distilled from the ongoing discussion:
            </p>

            <div className="space-y-3">
              {[
                { tier: 1, title: 'Takeaway 1: Foundation', desc: 'Core definition and axiomatic ground' },
                { tier: 2, title: 'Takeaway 2: Mechanism', desc: 'How the transformation works in practice' },
                { tier: 3, title: 'Takeaway 3: Best Practice', desc: 'Edge cases and optimization strategy' },
              ].map((h) => {
                const isUnlocked = activeHintTier >= h.tier || messages.length > 0;
                const hintText = currentMeta?.hints?.[h.tier - 1] || 'Break down complex problems into verifiable components and test boundary conditions.';
                
                return (
                  <div
                    key={h.tier}
                    className={`rounded-2xl border transition-all ${
                      isUnlocked
                        ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-100 p-3.5'
                        : 'bg-white/5 border-white/5 text-slate-400 p-3'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold flex items-center space-x-2">
                        <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] ${
                          isUnlocked ? 'bg-cyan-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'
                        }`}>
                          {h.tier}
                        </span>
                        <span>{h.title}</span>
                      </span>

                      {!isUnlocked && (
                        <button
                          onClick={() => {
                            sound.playClick();
                            setActiveHintTier(h.tier);
                          }}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-medium transition-colors cursor-pointer"
                        >
                          Reveal
                        </button>
                      )}
                    </div>

                    {isUnlocked ? (
                      <div className="mt-2 text-xs text-slate-200 bg-slate-950/60 p-3 rounded-xl border border-cyan-500/20 leading-relaxed font-sans animate-fadeIn">
                        {hintText}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 mt-1 pl-7">{h.desc}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Concept Launcher */}
          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-5 text-xs text-slate-300 backdrop-blur-xl space-y-3">
            <div className="font-bold text-cyan-400 flex items-center space-x-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>Explore Related Topics</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                'Machine Learning',
                'Calculus',
                'Distributed Systems',
                'Organic Chemistry',
                'Cognitive Biases',
                'Algorithms',
                'Macroeconomics'
              ].map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTopic(t);
                    handleSendMessage(`Can you explain ${t} thoroughly with key concepts, intuitive examples, and practical insights?`);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-cyan-500/20 hover:text-cyan-300 border border-white/10 text-[11px] text-slate-300 transition-all cursor-pointer"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Deep Dive Concept / Mental Model Modal */}
      {showDeepDiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-slate-950 border border-white/15 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl overflow-y-auto max-h-[85vh]">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                  <Brain className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Mental Model Breakdown</h3>
                  <p className="text-xs text-cyan-400 font-mono">{currentMeta?.conceptIdentified || topic}</p>
                </div>
              </div>
              <button
                onClick={() => setShowDeepDiveModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {isDeepDiveLoading ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-3">
                <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-slate-400">Synthesizing intuitive analogies & first principles...</span>
              </div>
            ) : deepDiveData ? (
              <div className="mt-5 space-y-4 text-xs text-slate-200">
                {/* Analogy */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                  <div className="font-bold text-cyan-400 flex items-center space-x-1.5 mb-1.5">
                    <span>💡 The Intuitive Analogy</span>
                  </div>
                  <p className="leading-relaxed text-slate-300">{deepDiveData.analogy}</p>
                </div>

                {/* First Principles */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                  <div className="font-bold text-blue-400 flex items-center space-x-1.5 mb-1.5">
                    <span>🔬 First Principles Breakdown</span>
                  </div>
                  <div className="whitespace-pre-line leading-relaxed font-mono text-[11px] text-slate-300">
                    {deepDiveData.firstPrinciples}
                  </div>
                </div>

                {/* Common Trap */}
                <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/30">
                  <div className="font-bold text-rose-300 flex items-center space-x-1.5 mb-1.5">
                    <span>⚠️ Common Misconception & Trap</span>
                  </div>
                  <p className="leading-relaxed text-rose-100">{deepDiveData.commonTrap}</p>
                </div>

                {/* Real World */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                  <div className="font-bold text-emerald-400 flex items-center space-x-1.5 mb-1.5">
                    <span>🌍 Real-World Application</span>
                  </div>
                  <p className="leading-relaxed text-slate-300">{deepDiveData.realWorld}</p>
                </div>

                {/* Socratic Riddle */}
                <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30">
                  <div className="font-bold text-cyan-300 flex items-center space-x-1.5 mb-1.5">
                    <span>🧩 Thought Experiment to Ponder</span>
                  </div>
                  <p className="leading-relaxed text-cyan-100">{deepDiveData.socraticRiddle}</p>
                </div>
              </div>
            ) : null}

            <div className="mt-6 pt-4 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setShowDeepDiveModal(false)}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Close & Return to Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attachment Fullscreen Viewer / Inspector Modal */}
      {selectedAttachmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-slate-950 border border-white/15 rounded-3xl max-w-3xl w-full p-6 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                  {selectedAttachmentModal.category === 'image' ? (
                    <ImageIcon className="w-5 h-5" />
                  ) : selectedAttachmentModal.category === 'code' ? (
                    <FileCode className="w-5 h-5" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white truncate max-w-sm sm:max-w-md">
                    {selectedAttachmentModal.name}
                  </h3>
                  <p className="text-xs text-cyan-400 font-mono">
                    {formatBytes(selectedAttachmentModal.size)} • {selectedAttachmentModal.type || 'file'}
                    {selectedAttachmentModal.lineCount ? ` • ${selectedAttachmentModal.lineCount} lines` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAttachmentModal(null)}
                className="text-slate-400 hover:text-white p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4">
              {selectedAttachmentModal.category === 'image' && selectedAttachmentModal.previewUrl ? (
                <div className="flex justify-center items-center bg-black/50 rounded-2xl p-4 border border-white/5 min-h-[250px]">
                  <img
                    src={selectedAttachmentModal.previewUrl}
                    alt={selectedAttachmentModal.name}
                    className="max-h-[60vh] max-w-full object-contain rounded-xl shadow-lg"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : selectedAttachmentModal.textContent ? (
                <div className="bg-slate-900/90 rounded-2xl p-4 border border-white/10 font-mono text-xs text-slate-200 overflow-x-auto whitespace-pre leading-relaxed max-h-[60vh]">
                  {selectedAttachmentModal.textContent}
                </div>
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Binary document file ({selectedAttachmentModal.type}) staged for AI analysis.
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex justify-between items-center shrink-0">
              <div className="text-[11px] text-slate-500">
                Ready for AI Socratic tutoring analysis
              </div>
              <div className="flex items-center space-x-2">
                {selectedAttachmentModal.textContent && (
                  <button
                    onClick={() => {
                      if (selectedAttachmentModal.textContent) {
                        navigator.clipboard.writeText(selectedAttachmentModal.textContent);
                        sound.playSuccess();
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer flex items-center space-x-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Content</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedAttachmentModal(null)}
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
