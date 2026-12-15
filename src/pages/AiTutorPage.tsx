import React, { useState } from 'react';
import { Send, Sparkles, User } from 'lucide-react';
import { motion } from 'motion/react';
import { CodeHighlighter, CyberRobotAvatar } from '../components/VisualWidgets';
import { apiRequest } from '../lib/api';

interface AiTutorPageProps {
  initialTopicContext?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface PerformanceSummary {
  xp: number;
  accuracyRate: number;
  recommendedDifficulty: string;
  weakCategories: string[];
}

const TUTOR_MODES = [
  { id: 'explain', label: 'Explain Concept' },
  { id: 'hint', label: 'Progressive Hint' },
  { id: 'debug-wrong-answer', label: 'Explain Wrong Answer' },
  { id: 'linux-command', label: 'Explain Linux Command' },
  { id: 'python-code', label: 'Explain Python Code' },
  { id: 'protocol', label: 'Network Protocol' },
  { id: 'practice-question', label: 'Generate Practice Question' },
  { id: 'weak-topics', label: 'Weak-Topic Revision' },
  { id: 'revision-notes', label: 'Revision Notes' },
  { id: 'study-plan', label: 'Personalized Study Plan' },
];

const SUGGESTED_FOLLOWUPS = [
  'Explain how parameterized queries stop SQL injection internally',
  'Break down `nmap -sC -sV 10.10.10.50` flag by flag',
  'Give me a beginner-friendly mental model of TCP 3-way handshake',
  'Generate an adaptive practice puzzle calibrated to my current XP and weak categories',
];

function renderRichMessageContent(content: string) {
  const segments = content.split(/(```[\s\S]*?```)/g);
  return segments.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim();
      return (
        <div key={idx} className="my-2.5">
          <CodeHighlighter code={inner} />
        </div>
      );
    }
    return (
      <span key={idx} className="whitespace-pre-wrap">
        {part}
      </span>
    );
  });
}

export function AiTutorPage({ initialTopicContext }: AiTutorPageProps) {
  const [mode, setMode] = useState('explain');
  const [contextTopic, setContextTopic] = useState(initialTopicContext || '');
  const [revealFull, setRevealFull] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Welcome to the CyberQuest AI Tutor. Ask about any topic from Stage 1 to Stage 10, paste a Linux command or Python snippet, request an adaptive practice puzzle, or diagnose weak puzzle categories. By default, I guide you with hints first unless you request the full solution.',
    },
  ]);
  const [performanceSummary, setPerformanceSummary] = useState<PerformanceSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitPrompt(textToSend: string, modeOverride?: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const activeMode = modeOverride || mode;
    if (modeOverride) setMode(modeOverride);

    const userMsg: ChatMessage = { role: 'user', content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setPrompt('');
    setError(null);
    setLoading(true);

    try {
      const res = await apiRequest<{
        reply: string;
        performanceSummary?: PerformanceSummary | null;
      }>('/api/ai/tutor', {
        method: 'POST',
        body: JSON.stringify({
          prompt: trimmed,
          mode: activeMode,
          contextTopic,
          revealFull,
          history: messages.slice(-6),
        }),
      });
      if (res.performanceSummary) {
        setPerformanceSummary(res.performanceSummary);
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setLoading(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    submitPrompt(prompt);
  }

  return (
    <div className="space-y-6">
      {/* Mascot Tutor Header */}
      <div className="cq-surface rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <CyberRobotAvatar size={64} />
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#00F5A0]">
              <span className="w-2 h-2 rounded-full bg-[#00F5A0]" aria-hidden="true" />
              <span>CyberQuest Mentor · Adaptive Engine Ready</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-1">
              AI Cybersecurity Tutor
            </h1>
            <p className="text-xs sm:text-sm text-[#9AA9BE] mt-0.5">
              Hint-first Socratic mentorship, adaptive puzzle practice, and weak-topic diagnostics across all 10 domains.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs text-[#F5F8FF] bg-[#05080F] border border-slate-800 px-4 py-2.5 rounded-xl cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={revealFull}
            onChange={(e) => setRevealFull(e.target.checked)}
            className="accent-[#00F5A0]"
          />
          <span>Allow Full Solution Explanations</span>
        </label>
      </div>

      {/* Mode & Context Controls */}
      <div className="p-5 rounded-2xl cq-surface space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {TUTOR_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                mode === m.id
                  ? 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] font-semibold'
                  : 'bg-[#05080F] text-[#9AA9BE] border border-slate-800 hover:border-slate-700 hover:text-[#F5F8FF]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            value={contextTopic}
            onChange={(e) => setContextTopic(e.target.value)}
            placeholder="Optional context (e.g., Stage 5 SQL Injection, CQ-NET-004, nmap -sV)"
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
          />
          <button
            type="button"
            onClick={() =>
              submitPrompt(
                contextTopic
                  ? `Generate a ${contextTopic} adaptive practice puzzle and walk me through the reasoning without giving away the answer immediately.`
                  : 'Diagnose my weak cybersecurity categories based on my progress and build a focused revision drill.',
                contextTopic ? 'practice-question' : 'weak-topics',
              )
            }
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#05080F] border border-slate-700 text-[#00CFFF] hover:border-[#00CFFF]/60 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{contextTopic ? 'Adaptive Practice Drill' : 'Diagnose Weak Topics'}</span>
          </button>
        </div>

        {performanceSummary && (
          <div className="p-3.5 rounded-xl bg-[#05080F] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[#00F5A0]">
                Recommended Tier: {performanceSummary.recommendedDifficulty}
              </span>
              <span className="text-[#9AA9BE] font-mono tabular-nums">
                Accuracy: {performanceSummary.accuracyRate}% ({performanceSummary.xp} XP)
              </span>
            </div>
            {performanceSummary.weakCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#9AA9BE]">Focus drills:</span>
                {performanceSummary.weakCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      submitPrompt(
                        `Create a ${performanceSummary.recommendedDifficulty}-tier practice challenge for ${cat} to strengthen my weak area.`,
                        'practice-question',
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#7867FF]/15 border border-[#7867FF]/35 text-[#F5F8FF] hover:border-[#00F5A0]/60 cursor-pointer disabled:opacity-50"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Conversation Console */}
      <div className="p-6 rounded-2xl cq-surface flex flex-col min-h-[440px]">
        <div className="flex-1 space-y-4 overflow-y-auto max-h-[480px] pr-1">
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`p-4 rounded-2xl text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#00F5A0]/10 border border-[#00F5A0]/30 text-[#F5F8FF] ml-auto max-w-3xl'
                  : 'bg-[#05080F] border border-slate-800 text-slate-200 mr-auto max-w-4xl'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono mb-2 text-[#9AA9BE]">
                {msg.role === 'assistant' ? (
                  <span className="text-[#00F5A0] font-semibold">CyberQuest Tutor</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#00CFFF]">
                    <User className="w-3.5 h-3.5" />
                    <span>Operator</span>
                  </span>
                )}
              </div>
              <div>{renderRichMessageContent(msg.content)}</div>
            </motion.div>
          ))}

          {loading && (
            <div className="p-4 rounded-2xl bg-[#05080F] border border-slate-800 text-xs text-[#00CFFF] max-w-xs flex items-center gap-3">
              <div className="flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00F5A0] animate-bounce" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#00CFFF] animate-bounce"
                  style={{ animationDelay: '120ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#7867FF] animate-bounce"
                  style={{ animationDelay: '240ms' }}
                />
              </div>
              <span>Analyzing security reasoning...</span>
            </div>
          )}
        </div>

        {/* Interactive Follow-Up Suggestions */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap gap-2">
          {SUGGESTED_FOLLOWUPS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => submitPrompt(s)}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-800 text-[11px] text-[#9AA9BE] hover:text-[#F5F8FF] hover:border-[#00CFFF]/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSend} className="mt-4 flex gap-3">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a cybersecurity question, request a CTF hint, or paste code to explain..."
            className="flex-1 px-4 py-3 rounded-xl bg-[#05080F] border border-slate-700 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 disabled:opacity-50 transition-all whitespace-nowrap cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
