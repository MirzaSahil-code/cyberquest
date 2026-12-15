import React, { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  NotebookPen,
  Terminal,
} from 'lucide-react';
import { CodeHighlighter, StageIcon } from '../components/VisualWidgets';
import { apiRequest } from '../lib/api';
import type { AppPage, LessonTopic, UserProfile } from '../types/cyberquest';

interface TopicDetailPageProps {
  lesson: LessonTopic;
  user: UserProfile | null;
  onBack: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onNavigate: (page: AppPage) => void;
  onAskAiAboutTopic: (topicTitle: string) => void;
}

export function TopicDetailPage({
  lesson,
  user,
  onBack,
  onUserUpdated,
  onNavigate,
  onAskAiAboutTopic,
}: TopicDetailPageProps) {
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [openInterview, setOpenInterview] = useState<Record<number, boolean>>({});
  const [noteTitle, setNoteTitle] = useState(`${lesson.title} — Study Notes`);
  const [noteContent, setNoteContent] = useState('');
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isCompleted = user?.completedLessonIds.includes(lesson.id) ?? false;

  async function handleCompleteLesson() {
    if (!user) {
      onNavigate('login');
      return;
    }
    setCompleting(true);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{
        alreadyCompleted: boolean;
        xpAwarded: number;
        user: UserProfile;
      }>(`/api/lessons/${lesson.id}/complete`, { method: 'POST' });
      onUserUpdated(res.user);
      setStatusMsg(
        res.alreadyCompleted
          ? 'Lesson already completed.'
          : `Module marked complete! +${res.xpAwarded} XP awarded.`,
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to mark lesson complete.');
    } finally {
      setCompleting(false);
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      await apiRequest('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          topicId: lesson.id,
          title: noteTitle,
          content: noteContent,
        }),
      });
      setNoteContent('');
      setNoteSavedMsg('Saved to your profile study notes.');
    } catch (err) {
      setNoteSavedMsg(err instanceof Error ? err.message : 'Failed to save note.');
    }
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#9AA9BE] hover:text-[#F5F8FF] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Knowledge Library</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onAskAiAboutTopic(lesson.title)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#0D1728] border border-slate-700 text-[#F5F8FF] hover:border-[#00CFFF]/60 transition-colors cursor-pointer"
          >
            <Bot className="w-4 h-4 text-[#00CFFF]" />
            <span>Ask AI Tutor</span>
          </button>

          <button
            type="button"
            onClick={handleCompleteLesson}
            disabled={completing}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              isCompleted
                ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/40'
                : 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isCompleted
                ? 'Completed'
                : completing
                  ? 'Saving...'
                  : `Complete Module (+${lesson.xpReward} XP)`}
            </span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/35 text-xs text-[#00F5A0]">
          {statusMsg}
        </div>
      )}

      {/* Title & Metadata Hero */}
      <div className="p-6 sm:p-8 rounded-2xl cq-surface space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#9AA9BE]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[#00F5A0]">
            <StageIcon order={lesson.stageOrder} className="w-4 h-4" />
            Stage {String(lesson.stageOrder).padStart(2, '0')}
          </span>
          <span aria-hidden="true">·</span>
          <span>{lesson.difficulty}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{lesson.estimatedMinutes} min read</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#00F5A0] tabular-nums">+{lesson.xpReward} XP</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] text-balance">
          {lesson.title}
        </h1>
        <p className="text-base text-[#9AA9BE] leading-relaxed max-w-3xl">{lesson.summary}</p>
      </div>

      {/* Sections 1-5: Distraction-Free Theory & Terminology */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <section className="p-6 rounded-2xl cq-surface space-y-3">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">01. Introduction</h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">{lesson.introduction}</p>
          </section>

          <section className="p-6 rounded-2xl cq-surface space-y-3">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
              02. Why This Matters in Security
            </h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">{lesson.importance}</p>
          </section>

          <section className="p-6 rounded-2xl cq-surface space-y-3">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
              03. How It Works Internally
            </h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">{lesson.howItWorksInternally}</p>
          </section>

          <section className="p-6 rounded-2xl cq-surface space-y-3">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">04. Technical Deep Dive</h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">{lesson.technicalExplanation}</p>
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <section className="p-6 rounded-2xl cq-surface space-y-4">
            <h2 className="text-base font-display font-bold text-[#F5F8FF]">05. Key Terminology</h2>
            <div className="space-y-4">
              {lesson.terminology.map((item) => (
                <div key={item.term} className="pb-3 border-b border-slate-800/70 last:border-0 last:pb-0">
                  <p className="text-sm font-semibold text-[#00F5A0]">{item.term}</p>
                  <p className="text-xs text-[#9AA9BE] mt-1 leading-relaxed">{item.definition}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="p-6 rounded-2xl cq-surface space-y-3">
            <div className="flex items-center gap-2">
              <NotebookPen className="w-4 h-4 text-[#00CFFF]" />
              <h2 className="text-base font-display font-bold text-[#F5F8FF]">Save Study Note</h2>
            </div>
            <form onSubmit={handleSaveNote} className="space-y-3">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              />
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write key commands or takeaways to remember..."
                required
                className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              />
              <button
                type="submit"
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-[#0D1728] border border-slate-700 text-[#F5F8FF] hover:border-[#00F5A0]/50 transition-colors cursor-pointer"
              >
                Save Note to Profile
              </button>
              {noteSavedMsg && <p className="text-xs text-[#00F5A0]">{noteSavedMsg}</p>}
            </form>
          </section>
        </aside>
      </div>

      {/* Sections 6-7: Visual Architecture Diagram + Real-World Examples */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
              06. Visual Architecture Diagram
            </h2>
            <span className="text-xs font-mono text-[#00CFFF]">{lesson.diagramSpec.caption}</span>
          </div>

          {lesson.stageOrder === 2 && (
            <div className="rounded-xl overflow-hidden border border-slate-800">
              <img
                src="/src/assets/images/diagram_network_topology_1797351894447.jpg"
                alt="Network security layered topology"
                referrerPolicy="no-referrer"
                className="w-full h-48 object-cover"
              />
            </div>
          )}

          <div className="space-y-2.5">
            {lesson.diagramSpec.nodes.map((node, idx) => (
              <div
                key={node.label}
                className="p-3.5 rounded-xl bg-[#05080F] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#00F5A0] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-semibold text-[#F5F8FF]">{node.label}</span>
                </div>
                <span className="text-xs text-[#9AA9BE]">{node.detail}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-4">
          <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
            07. Real-World Security Cases
          </h2>
          <div className="space-y-4">
            {lesson.realWorldExamples.map((ex) => (
              <div key={ex.title} className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-1.5">
                <h3 className="text-sm font-semibold text-[#F5F8FF]">{ex.title}</h3>
                <p className="text-xs text-[#9AA9BE] leading-relaxed">{ex.scenario}</p>
                <p className="text-xs text-amber-300 leading-relaxed">Impact: {ex.impact}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Sections 8-9: Practical Demonstrations & Commands */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#00F5A0]" />
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">08. Practical Demonstrations</h2>
          </div>
          {lesson.practicalDemonstrations.map((demo) => (
            <div key={demo.title} className="space-y-2.5">
              <p className="text-sm font-medium text-[#F5F8FF]">{demo.title}</p>
              <CodeHighlighter code={demo.codeOrOutput} />
              <p className="text-xs text-[#9AA9BE] leading-relaxed">{demo.walkthrough}</p>
            </div>
          ))}
        </section>

        <section className="lg:col-span-6 p-6 rounded-2xl cq-surface space-y-4">
          <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
            09. Commands, Tools & Breakdown
          </h2>
          {lesson.commandsAndTools.length === 0 ? (
            <p className="text-xs text-[#9AA9BE]">Apply concepts using the Practical Cybersecurity Labs workbench.</p>
          ) : (
            <div className="space-y-3">
              {lesson.commandsAndTools.map((cmd) => (
                <div key={cmd.command} className="p-3.5 rounded-xl bg-[#05080F] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-xs font-mono font-semibold text-[#00CFFF]">{cmd.command}</code>
                    <span className="text-xs text-[#9AA9BE]">{cmd.purpose}</span>
                  </div>
                  <pre className="text-xs font-mono text-slate-200 overflow-x-auto">{cmd.example}</pre>
                  <p className="text-xs text-[#9AA9BE]">{cmd.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Section 10: Tiered Exercises */}
      <section className="p-6 rounded-2xl cq-surface space-y-5">
        <div>
          <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
            10. Progressive Exercises (Beginner to Master)
          </h2>
          <p className="text-xs text-[#9AA9BE] mt-1">
            Work through each tier in order. Reveal a hint before checking the complete step-by-step solution.
          </p>
        </div>

        <div className="space-y-4">
          {lesson.exercises.map((ex, idx) => (
            <div key={ex.title} className="p-5 rounded-xl bg-[#05080F] border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#00F5A0]">{ex.level} Tier</span>
                <span className="text-sm font-semibold text-[#F5F8FF]">{ex.title}</span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">{ex.prompt}</p>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setRevealedHints((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0D1728] border border-slate-700 text-[#00CFFF] hover:border-[#00CFFF]/50 cursor-pointer"
                >
                  {revealedHints[idx] ? 'Hide Hint' : 'Show Hint'}
                </button>
                <button
                  type="button"
                  onClick={() => setRevealedSolutions((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0D1728] border border-slate-700 text-[#00F5A0] hover:border-[#00F5A0]/50 cursor-pointer"
                >
                  {revealedSolutions[idx] ? 'Hide Solution' : 'Reveal Step-by-Step Solution'}
                </button>
              </div>

              {revealedHints[idx] && (
                <div className="p-3 rounded-xl bg-[#00CFFF]/10 border border-[#00CFFF]/25 text-xs text-sky-200">
                  Hint: {ex.hint}
                </div>
              )}

              {revealedSolutions[idx] && (
                <div className="p-3 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/25 text-xs text-emerald-200 leading-relaxed">
                  Solution: {ex.solution}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Sections 11-12: Common Mistakes & Interview Questions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-4">
          <h2 className="text-lg font-display font-bold text-[#F5F8FF]">11. Common Mistakes to Avoid</h2>
          {lesson.commonMistakes.map((m) => (
            <div key={m.mistake} className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-1.5">
              <p className="text-sm font-medium text-red-300">{m.mistake}</p>
              <p className="text-xs text-[#9AA9BE]">Risk: {m.whyDangerous}</p>
              <p className="text-xs text-[#00F5A0]">Fix: {m.fix}</p>
            </div>
          ))}
        </section>

        <section className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
              12. Interview Questions & Examination
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Take Stage Exam</span>
            </button>
          </div>

          <div className="space-y-3">
            {lesson.interviewQuestions.map((qa, i) => (
              <div key={qa.question} className="rounded-xl bg-[#05080F] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setOpenInterview((p) => ({ ...p, [i]: !p[i] }))}
                  className="w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="text-sm font-medium text-[#F5F8FF]">{qa.question}</span>
                  {openInterview[i] ? (
                    <ChevronUp className="w-4 h-4 text-[#9AA9BE] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#9AA9BE] shrink-0" />
                  )}
                </button>
                {openInterview[i] && (
                  <div className="px-4 pb-4 pt-2 text-xs text-[#9AA9BE] leading-relaxed border-t border-slate-800/80">
                    {qa.answer}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
