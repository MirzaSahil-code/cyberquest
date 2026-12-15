import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Crown, Lock, NotebookPen, Printer, Trash2, Trophy, User } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  AchievementBadge,
  AppPage,
  ExamResultRecord,
  LeaderboardEntry,
  StudyNote,
  UserProfile,
} from '../types/cyberquest';

/* ─── LEADERBOARD PAGE ───────────────────────────────────────────────────── */

interface LeaderboardPageProps {
  currentUser: UserProfile | null;
}

export function LeaderboardPage({ currentUser }: LeaderboardPageProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [tab, setTab] = useState<'global' | 'weekly'>('global');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ entries: LeaderboardEntry[] }>('/api/leaderboard')
      .then((res) => setEntries(res.entries))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const sorted = [...entries].sort((a, b) =>
    tab === 'weekly' ? b.weeklyXp - a.weeklyXp : b.xp - a.xp,
  );
  const podium = sorted.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">Competitive Standings</p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-1">
            Global & Weekly Leaderboard
          </h1>
          <p className="text-sm text-[#9AA9BE] mt-1">
            Rankings update immediately when operators verify puzzles, capture CTF flags, or pass examinations.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A1220] border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('global')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'global' ? 'bg-[#0D1728] text-[#F5F8FF] border border-slate-700' : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
            }`}
          >
            All-Time Global
          </button>
          <button
            type="button"
            onClick={() => setTab('weekly')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'weekly' ? 'bg-[#0D1728] text-[#F5F8FF] border border-slate-700' : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
            }`}
          >
            Weekly Competition
          </button>
        </div>
      </div>

      {/* Top 3 Podium Highlight */}
      {!loading && podium.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {podium.map((entry, idx) => {
            const podiumAccent =
              idx === 0
                ? 'border-[#00F5A0]/50 text-[#00F5A0]'
                : idx === 1
                  ? 'border-[#00CFFF]/45 text-[#00CFFF]'
                  : 'border-[#7867FF]/45 text-[#7867FF]';
            return (
              <div key={entry.id} className={`p-5 rounded-2xl cq-surface border ${podiumAccent} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold">RANK #{idx + 1}</span>
                  <Crown className="w-4 h-4" />
                </div>
                <p className="text-base font-display font-bold text-[#F5F8FF] truncate">{entry.name}</p>
                <p className="text-xs font-mono text-[#9AA9BE]">@{entry.handle} · {entry.rankTitle}</p>
                <p className="text-xl font-display font-bold tabular-nums pt-1">
                  {tab === 'weekly' ? entry.weeklyXp : entry.xp} XP
                </p>
              </div>
            );
          })}
        </div>
      )}

      <div className="p-6 rounded-2xl cq-surface">
        {loading ? (
          <p className="text-sm text-[#9AA9BE]">Loading standings...</p>
        ) : sorted.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <Trophy className="w-6 h-6 text-[#9AA9BE] mx-auto" />
            <p className="text-sm font-medium text-[#F5F8FF]">No student operators ranked yet</p>
            <p className="text-xs text-[#9AA9BE]">
              Create a student account and solve your first challenge to claim Rank #1.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[#9AA9BE] border-b border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Rank</th>
                  <th className="py-3 pr-4">Operator</th>
                  <th className="py-3 pr-4">Title</th>
                  <th className="py-3 pr-4 text-right">Level</th>
                  <th className="py-3 pr-4 text-right">Solves</th>
                  <th className="py-3 pr-4 text-right">Accuracy</th>
                  <th className="py-3 pr-4 text-right">Streak</th>
                  <th className="py-3 text-right">{tab === 'weekly' ? 'Weekly XP' : 'Total XP'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {sorted.map((entry, idx) => {
                  const isMe = currentUser?.id === entry.id;
                  return (
                    <tr
                      key={entry.id}
                      className={isMe ? 'bg-[#00F5A0]/10 text-[#F5F8FF]' : 'text-slate-300 hover:bg-[#05080F]/60'}
                    >
                      <td className="py-3 pr-4 font-mono tabular-nums text-[#00F5A0] font-semibold">
                        #{idx + 1}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-medium text-[#F5F8FF]">{entry.name}</span>{' '}
                        <span className="font-mono text-[#9AA9BE]">@{entry.handle}</span>
                      </td>
                      <td className="py-3 pr-4 text-[#9AA9BE]">{entry.rankTitle}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{entry.level}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{entry.solvedCount}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{entry.accuracyRate}%</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{entry.streak}d</td>
                      <td className="py-3 text-right font-mono font-semibold text-[#00F5A0] tabular-nums">
                        {tab === 'weekly' ? entry.weeklyXp : entry.xp}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── ACHIEVEMENTS & CERTIFICATES PAGE ───────────────────────────────────── */

interface AchievementsPageProps {
  user: UserProfile | null;
  badges: AchievementBadge[];
  examResults: ExamResultRecord[];
  onNavigate: (page: AppPage) => void;
}

export function AchievementsPage({ user, badges, examResults, onNavigate }: AchievementsPageProps) {
  const earnedSet = new Set(user?.earnedBadges || []);
  const passedExams = examResults.filter((r) => r.passed);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-6 sm:p-8 rounded-2xl cq-surface">
        <div className="lg:col-span-9 space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[#7867FF]">Credentials & Milestones</p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF]">
            Achievements & Certificates
          </h1>
          <p className="text-sm text-[#9AA9BE] max-w-2xl">
            Earn badges for practical consistency across domains and unlock official CyberQuest certificates by passing timed examinations.
          </p>
        </div>
        <div className="lg:col-span-3 flex justify-center">
          <img
            src="/src/assets/images/badge_mastery_shield_1797351893703.jpg"
            alt="CyberQuest Mastery Shield Emblem"
            referrerPolicy="no-referrer"
            className="w-28 h-28 rounded-2xl object-cover border border-[#7867FF]/45 shadow-[0_0_24px_-6px_rgba(120,103,255,0.4)]"
          />
        </div>
      </div>

      {/* Certificates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-bold text-[#F5F8FF]">Earned Certificates</h2>
          {passedExams.length > 0 && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#0D1728] border border-slate-700 text-[#F5F8FF] hover:border-[#00CFFF]/50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Certificates</span>
            </button>
          )}
        </div>

        {passedExams.length === 0 ? (
          <div className="p-6 rounded-2xl cq-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#F5F8FF]">No examination certificates earned yet</p>
              <p className="text-xs text-[#9AA9BE]">
                Pass any Stage Certification or the Master Comprehensive Exam in the Examination Centre.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 whitespace-nowrap cursor-pointer"
            >
              Go to Exam Centre
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {passedExams.map((cert) => (
              <div
                key={cert.id}
                className="p-6 rounded-2xl cq-surface border border-[#00F5A0]/45 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-[#00F5A0] font-mono">
                  <span>VERIFIED CERTIFICATE</span>
                  <span>ID: {cert.id.toUpperCase()}</span>
                </div>
                <h3 className="text-lg font-display font-bold text-[#F5F8FF]">{cert.examTitle}</h3>
                <p className="text-xs text-[#9AA9BE]">
                  Awarded to <span className="font-semibold text-[#F5F8FF]">{user?.name}</span> (@{user?.handle})
                </p>
                <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs text-[#9AA9BE] tabular-nums">
                  <span>Score: {cert.scorePercent}%</span>
                  <span>Issued: {cert.createdAt.slice(0, 10)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Achievement Badges */}
      <section className="space-y-4">
        <h2 className="text-lg font-display font-bold text-[#F5F8FF]">Achievement Badges</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((b) => {
            const unlocked = earnedSet.has(b.id);
            return (
              <div
                key={b.id}
                className={`p-5 rounded-2xl border space-y-3 transition-all ${
                  unlocked
                    ? 'cq-surface border-[#7867FF]/50 shadow-[0_0_24px_-12px_rgba(120,103,255,0.45)]'
                    : 'bg-[#070B14] border-slate-900 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#7867FF]">{b.tier}</span>
                  {unlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-[#00F5A0]" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-600" />
                  )}
                </div>
                <h3 className="text-base font-display font-bold text-[#F5F8FF]">{b.title}</h3>
                <p className="text-xs text-[#9AA9BE] leading-relaxed">{b.description}</p>
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{b.criteria}</span>
                  <span className="font-mono text-[#00F5A0] tabular-nums">+{b.xpBonus} XP</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ─── USER PROFILE & SAVED NOTES PAGE ────────────────────────────────────── */

interface ProfilePageProps {
  user: UserProfile | null;
  examResults: ExamResultRecord[];
  onNavigate: (page: AppPage) => void;
}

export function ProfilePage({ user, examResults, onNavigate }: ProfilePageProps) {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ notes: StudyNote[] }>('/api/notes')
      .then((res) => setNotes(res.notes))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="p-8 rounded-2xl cq-surface text-center space-y-4">
        <User className="w-8 h-8 text-[#9AA9BE] mx-auto" />
        <h1 className="text-xl font-display font-bold text-[#F5F8FF]">
          Sign in to view your Profile & Study Notes
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<{ note: StudyNote }>('/api/notes', {
        method: 'POST',
        body: JSON.stringify({ title, content }),
      });
      setNotes((prev) => [res.note, ...prev]);
      setTitle('');
      setContent('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    }
  }

  async function handleDeleteNote(id: string) {
    try {
      await apiRequest(`/api/notes/${id}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-8">
      <div className="p-6 sm:p-8 rounded-2xl cq-surface flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-[#00F5A0]">
            @{user.handle} · {user.role.toUpperCase()}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF]">{user.name}</h1>
          <p className="text-xs text-[#9AA9BE]">
            {user.email} · Joined {user.createdAt.slice(0, 10)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 text-center">
          <div>
            <p className="text-xl font-display font-bold text-[#00F5A0] tabular-nums">{user.xp}</p>
            <p className="text-xs text-[#9AA9BE]">Total XP</p>
          </div>
          <div>
            <p className="text-xl font-display font-bold text-[#F5F8FF] tabular-nums">{user.level}</p>
            <p className="text-xs text-[#9AA9BE]">Level</p>
          </div>
          <div>
            <p className="text-xl font-display font-bold text-[#00CFFF] tabular-nums">
              {examResults.filter((r) => r.passed).length}
            </p>
            <p className="text-xs text-[#9AA9BE]">Certificates</p>
          </div>
        </div>
      </div>

      {/* Personal Study Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center gap-2">
            <NotebookPen className="w-4 h-4 text-[#00F5A0]" />
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">Create Study Note</h2>
          </div>

          <form onSubmit={handleCreateNote} className="space-y-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title (e.g., Wireshark Display Filters)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
            />
            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Commands, cheatsheets, exam review items..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
            />
            {error && <p className="text-xs text-red-300">{error}</p>}
            <button
              type="submit"
              className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
            >
              Save Note
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
              Saved Notes ({notes.length})
            </h2>
            <Award className="w-4 h-4 text-[#7867FF]" />
          </div>

          {notes.length === 0 ? (
            <p className="text-xs text-[#9AA9BE]">
              No notes saved yet. Capture study notes here or directly inside any Topic Module.
            </p>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <div key={n.id} className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#F5F8FF]">{n.title}</h3>
                      <p className="text-xs font-mono text-[#9AA9BE]">{n.updatedAt.slice(0, 10)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      className="p-1.5 text-[#9AA9BE] hover:text-red-400 cursor-pointer"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
