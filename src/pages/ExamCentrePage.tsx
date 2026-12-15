import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, FileCheck2, Play, Sparkles, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { apiRequest } from '../lib/api';
import type { AppPage, ExamDefinition, ExamResultRecord, UserProfile } from '../types/cyberquest';

interface ExamCentrePageProps {
  exams: ExamDefinition[];
  results: ExamResultRecord[];
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onExamRecorded: (result: ExamResultRecord) => void;
  onNavigate: (page: AppPage) => void;
}

export function ExamCentrePage({
  exams,
  results,
  user,
  onUserUpdated,
  onExamRecorded,
  onNavigate,
}: ExamCentrePageProps) {
  const [activeExam, setActiveExam] = useState<ExamDefinition | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<ExamResultRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeExam || latestResult) return;
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExam, secondsLeft, latestResult]);

  function startExam(exam: ExamDefinition) {
    if (!user) {
      onNavigate('login');
      return;
    }
    setActiveExam(exam);
    setAnswers({});
    setLatestResult(null);
    setError(null);
    const secs = exam.timeLimitMinutes * 60;
    setTotalSeconds(secs);
    setSecondsLeft(secs);
  }

  async function handleSubmitExam(e: React.FormEvent) {
    e.preventDefault();
    if (!activeExam || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const elapsed = Math.max(1, totalSeconds - secondsLeft);
      const res = await apiRequest<{
        result: ExamResultRecord;
        user: UserProfile;
      }>(`/api/exams/${activeExam.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, durationSeconds: elapsed }),
      });
      setLatestResult(res.result);
      onUserUpdated(res.user);
      onExamRecorded(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Exam submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const timePct = totalSeconds > 0 ? Math.round((secondsLeft / totalSeconds) * 100) : 100;

  if (activeExam) {
    return (
      <div className="space-y-6 pb-12">
        <div className="p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">
                {activeExam.scopeType === 'master'
                  ? 'Master Comprehensive Examination'
                  : `Stage ${activeExam.stageOrder} Certification Exam`}
              </p>
              <h1 className="text-xl sm:text-2xl font-display font-bold text-[#F5F8FF] mt-1">
                {activeExam.title}
              </h1>
            </div>

            <div className="flex items-center gap-4">
              {!latestResult && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#05080F] border border-[#00CFFF]/35 font-mono text-sm text-[#00CFFF] tabular-nums">
                  <Clock className="w-4 h-4" />
                  <span>
                    {mm}:{ss}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveExam(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#05080F] border border-slate-700 text-[#9AA9BE] hover:text-[#F5F8FF] cursor-pointer"
              >
                Exit Exam
              </button>
            </div>
          </div>

          {!latestResult && (
            <div className="h-1.5 rounded-full bg-[#05080F] overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] transition-all duration-1000"
                style={{ width: `${timePct}%` }}
              />
            </div>
          )}
        </div>

        {latestResult ? (
          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`p-6 sm:p-8 rounded-2xl border ${
                latestResult.passed
                  ? 'bg-[#00F5A0]/10 border-[#00F5A0]/40'
                  : 'bg-red-500/10 border-red-500/40'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#F5F8FF]">
                    {latestResult.passed && <Sparkles className="w-3.5 h-3.5 text-[#00F5A0]" />}
                    <span>{latestResult.passed ? 'Examination Passed' : 'Passing Threshold Not Met'}</span>
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] tabular-nums">
                    Score: {latestResult.scorePercent}% ({latestResult.correctCount}/{latestResult.totalQuestions} correct)
                  </h2>
                  <p className="text-xs text-slate-300">
                    Required passing score: {activeExam.passingScorePercent}% · XP awarded:{' '}
                    <span className="font-mono text-[#00F5A0]">+{latestResult.xpAwarded} XP</span>
                  </p>
                </div>
                {latestResult.passed && (
                  <button
                    type="button"
                    onClick={() => onNavigate('achievements')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>View Certificate</span>
                  </button>
                )}
              </div>
            </motion.div>

            <div className="space-y-4">
              <h3 className="text-lg font-display font-bold text-[#F5F8FF]">
                Detailed Answer Explanations
              </h3>
              {latestResult.feedback?.map((fb, idx) => (
                <div key={fb.questionId} className="p-5 rounded-2xl cq-surface space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[#F5F8FF]">
                      {idx + 1}. {fb.prompt}
                    </p>
                    {fb.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-[#00F5A0] shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[#9AA9BE] leading-relaxed">{fb.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitExam} className="space-y-5">
            {activeExam.questions.map((q, idx) => (
              <div key={q.id} className="p-6 rounded-2xl cq-surface space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9AA9BE]">
                  <span className="font-mono text-[#00CFFF]">
                    Question {idx + 1} of {activeExam.questions.length}
                  </span>
                  <span>
                    {q.topicTag} · {q.difficulty}
                    {q.isPractical ? ' · Practical Scenario' : ''}
                  </span>
                </div>
                <p className="text-base font-medium text-[#F5F8FF]">{q.prompt}</p>
                <div className="space-y-2 pt-1">
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={opt}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border text-sm cursor-pointer transition-colors ${
                        answers[q.id] === optIdx
                          ? 'bg-[#00F5A0]/10 border-[#00F5A0]/50 text-[#F5F8FF]'
                          : 'bg-[#05080F] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === optIdx}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className="mt-1 accent-[#00F5A0]"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Grading Examination...' : 'Submit Examination for Grading'}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">
          Randomized Timed Assessments
        </p>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-1">
          Examination Centre
        </h1>
        <p className="text-sm text-[#9AA9BE] mt-1 max-w-2xl">
          Demonstrate both theoretical understanding and practical judgment to unlock advanced stages and earn verified CyberQuest certificates.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {exams.map((ex) => {
          const passed = results.some((r) => r.examId === ex.id && r.passed);
          return (
            <div key={ex.id} className="p-6 rounded-2xl cq-surface cq-card-hover flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#00CFFF]">
                    {ex.scopeType === 'master' ? 'MASTER CAPSTONE' : `STAGE ${ex.stageOrder} EXAM`}
                  </span>
                  <span className="font-mono text-[#00F5A0] tabular-nums font-semibold">+{ex.xpReward} XP</span>
                </div>
                <h2 className="text-lg font-display font-bold text-[#F5F8FF]">{ex.title}</h2>
                <p className="text-sm text-[#9AA9BE] leading-relaxed">{ex.description}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#9AA9BE] tabular-nums">
                  <span>{ex.questionCount} randomized questions</span>
                  <span aria-hidden="true">·</span>
                  <span>{ex.timeLimitMinutes} min limit</span>
                  <span aria-hidden="true">·</span>
                  <span>Pass &ge; {ex.passingScorePercent}%</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-3">
                {passed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00F5A0]">
                    <CheckCircle2 className="w-4 h-4" />
                    Passed & Certified
                  </span>
                ) : (
                  <span className="text-xs text-[#9AA9BE]">Server-graded with explanations</span>
                )}

                <button
                  type="button"
                  onClick={() => startExam(ex)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{passed ? 'Retake Exam' : 'Start Exam'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {results.length > 0 && (
        <div className="p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[#00CFFF]" />
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">Your Examination History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[#9AA9BE] border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Examination</th>
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">XP Earned</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {results.map((r) => (
                  <tr key={r.id} className="text-slate-300">
                    <td className="py-2.5 pr-4 font-medium text-[#F5F8FF]">{r.examTitle}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums">
                      {r.scorePercent}% ({r.correctCount}/{r.totalQuestions})
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className={r.passed ? 'text-[#00F5A0] font-semibold' : 'text-red-400 font-semibold'}>
                        {r.passed ? 'Passed' : 'Not Passed'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#00F5A0] tabular-nums">+{r.xpAwarded}</td>
                    <td className="py-2.5 font-mono tabular-nums text-[#9AA9BE]">{r.createdAt.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
