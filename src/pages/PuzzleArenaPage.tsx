import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Bug,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Crosshair,
  Flame,
  Flag,
  Globe,
  HelpCircle,
  History,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  Lock,
  Network,
  Puzzle,
  RotateCcw,
  Search,
  SearchCheck,
  Send,
  Sparkles,
  Terminal,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CodeHighlighter } from '../components/VisualWidgets';
import { apiRequest } from '../lib/api';
import type {
  AppPage,
  ChallengeType,
  DifficultyLevel,
  PuzzleAttemptRecord,
  PuzzleCategorySummary,
  PuzzleChallenge,
  UserProfile,
} from '../types/cyberquest';

interface PuzzleArenaPageProps {
  mode: 'puzzles' | 'ctf';
  puzzles: PuzzleChallenge[];
  categories: PuzzleCategorySummary[];
  attempts: PuzzleAttemptRecord[];
  selectedPuzzleId: string | null;
  onSelectPuzzle: (id: string | null) => void;
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onNavigate: (page: AppPage) => void;
  onOpenLesson: (lessonId: string) => void;
  onAskAiForHint: (puzzle: PuzzleChallenge, lastWrongAnswer?: string) => void;
}

const CANONICAL_CATEGORY_NAMES = [
  'Computer Fundamentals',
  'Networking',
  'Linux and Windows',
  'Python and Scripting',
  'Web Application Security',
  'Ethical Hacking',
  'Cryptography',
  'Digital Forensics',
  'Malware Analysis',
  'Advanced Cybersecurity and CTF',
] as const;

const DIFFICULTIES: DifficultyLevel[] = ['Beginner', 'Intermediate', 'Advanced', 'Master', 'Easy', 'Expert'];

const CHALLENGE_TYPES: ChallengeType[] = [
  'Multiple choice',
  'Fill in the blank',
  'Linux terminal simulation',
  'Networking and packet analysis',
  'Python code analysis',
  'Log file investigation',
  'Cryptography and decoding',
  'Find the vulnerability',
  'Digital forensic investigation',
  'CTF flag submission',
  'Security configuration',
];

const TIER_THRESHOLDS = [
  { tier: 'Beginner', xp: 0, reward: 50 },
  { tier: 'Intermediate', xp: 300, reward: 100 },
  { tier: 'Advanced', xp: 1000, reward: 150 },
  { tier: 'Master', xp: 2200, reward: 250 },
];

const CATEGORY_BADGE_STYLES: Record<string, string> = {
  'Computer Fundamentals': 'text-emerald-300 border-emerald-400/35 bg-emerald-400/10',
  Networking: 'text-[#00CFFF] border-[#00CFFF]/35 bg-[#00CFFF]/10',
  'Linux and Windows': 'text-[#00F5A0] border-[#00F5A0]/35 bg-[#00F5A0]/10',
  'Python and Scripting': 'text-sky-300 border-sky-400/35 bg-sky-400/10',
  'Web Application Security': 'text-amber-300 border-amber-400/35 bg-amber-400/10',
  'Ethical Hacking': 'text-rose-300 border-rose-400/35 bg-rose-400/10',
  Cryptography: 'text-[#7867FF] border-[#7867FF]/40 bg-[#7867FF]/12',
  'Digital Forensics': 'text-cyan-300 border-cyan-400/35 bg-cyan-400/10',
  'Malware Analysis': 'text-red-300 border-red-400/35 bg-red-400/10',
  'Advanced Cybersecurity and CTF': 'text-[#00F5A0] border-[#00F5A0]/40 bg-[#00F5A0]/12',
};

function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const cls = className || 'w-5 h-5';
  switch (category) {
    case 'Computer Fundamentals':
      return <Cpu className={cls} />;
    case 'Networking':
      return <Network className={cls} />;
    case 'Linux and Windows':
      return <Terminal className={cls} />;
    case 'Python and Scripting':
      return <Code2 className={cls} />;
    case 'Web Application Security':
      return <Globe className={cls} />;
    case 'Ethical Hacking':
      return <Crosshair className={cls} />;
    case 'Cryptography':
      return <KeyRound className={cls} />;
    case 'Digital Forensics':
      return <SearchCheck className={cls} />;
    case 'Malware Analysis':
      return <Bug className={cls} />;
    default:
      return <Flag className={cls} />;
  }
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PuzzleArenaPage({
  mode,
  puzzles,
  categories,
  attempts,
  selectedPuzzleId,
  onSelectPuzzle,
  user,
  onUserUpdated,
  onNavigate,
  onOpenLesson,
  onAskAiForHint,
}: PuzzleArenaPageProps) {
  const [viewMode, setViewMode] = useState<'hub' | 'workbench' | 'history'>(
    mode === 'ctf' || selectedPuzzleId ? 'workbench' : 'hub',
  );
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'solved' | 'unsolved' | 'timed'>('all');

  const [answerInput, setAnswerInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    xpAwarded?: number;
    newBadges?: string[];
  } | null>(null);

  // Per-puzzle local overrides after live server calls
  const [hintsByPuzzle, setHintsByPuzzle] = useState<Record<string, string[]>>({});
  const [hintsUsedOverride, setHintsUsedOverride] = useState<Record<string, number>>({});
  const [adjustedXpOverride, setAdjustedXpOverride] = useState<Record<string, number>>({});
  const [solutionByPuzzle, setSolutionByPuzzle] = useState<
    Record<string, { explanation: string; steps: string[] }>
  >({});

  // Live challenge timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Simulated Linux terminal state per puzzle
  const [terminalCmd, setTerminalCmd] = useState('');
  const [terminalLog, setTerminalLog] = useState<{ id: string; command: string; output: string }[]>([]);

  useEffect(() => {
    if (mode === 'ctf') {
      setViewMode('workbench');
    } else if (selectedPuzzleId) {
      setViewMode('workbench');
    } else {
      setViewMode('hub');
    }
  }, [mode, selectedPuzzleId]);

  const arenaItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return puzzles.filter((p) => {
      if (mode === 'ctf' && !p.isCtf) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      const catName = p.canonicalCategory || p.category;
      if (categoryFilter !== 'all' && catName !== categoryFilter && p.category !== categoryFilter) {
        return false;
      }
      if (typeFilter !== 'all' && p.challengeType !== typeFilter) return false;
      const solved = Boolean(p.solvedByUser || user?.solvedPuzzleIds.includes(p.id));
      const unlocked = p.isUnlocked !== false;
      if (statusFilter === 'unlocked' && !unlocked) return false;
      if (statusFilter === 'solved' && !solved) return false;
      if (statusFilter === 'unsolved' && solved) return false;
      if (statusFilter === 'timed' && !p.isTimed) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.subtopic.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [puzzles, mode, difficultyFilter, categoryFilter, typeFilter, statusFilter, search, user]);

  const activePuzzle =
    arenaItems.find((p) => p.id === selectedPuzzleId) ||
    puzzles.find((p) => p.id === selectedPuzzleId) ||
    arenaItems[0] ||
    null;

  const isSolved = activePuzzle
    ? Boolean(activePuzzle.solvedByUser || user?.solvedPuzzleIds.includes(activePuzzle.id))
    : false;
  const isUnlocked = activePuzzle ? activePuzzle.isUnlocked !== false : true;

  // Reset timer and terminal log when switching puzzle
  useEffect(() => {
    setElapsedSeconds(0);
    setTerminalLog([]);
    setTerminalCmd('');
  }, [activePuzzle?.id]);

  // Increment timer while viewing an unlocked, unsolved puzzle in workbench
  useEffect(() => {
    if (viewMode !== 'workbench' || !activePuzzle || !isUnlocked || isSolved) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [viewMode, activePuzzle, isUnlocked, isSolved]);

  const activeHints = activePuzzle
    ? hintsByPuzzle[activePuzzle.id] ?? activePuzzle.hints ?? []
    : [];
  const totalHints = activePuzzle?.totalHints ?? 3;
  const hintsUsedCount = activePuzzle
    ? hintsUsedOverride[activePuzzle.id] ?? activePuzzle.hintsUsedByUser ?? activeHints.length
    : 0;
  const currentAdjustedXp = activePuzzle
    ? adjustedXpOverride[activePuzzle.id] ?? activePuzzle.adjustedXpReward ?? activePuzzle.xpReward
    : 0;

  const activeSolution = activePuzzle
    ? solutionByPuzzle[activePuzzle.id]?.explanation || activePuzzle.solutionExplanation
    : undefined;
  const activeSteps = activePuzzle
    ? solutionByPuzzle[activePuzzle.id]?.steps || activePuzzle.stepByStepSolution || []
    : [];

  const dailyPuzzle = useMemo(() => puzzles.find((p) => p.isDaily) || puzzles[0] || null, [puzzles]);
  const weeklyPuzzle = useMemo(
    () => puzzles.find((p) => p.isWeekly) || puzzles.find((p) => p.isCtf) || puzzles[1] || null,
    [puzzles],
  );

  const solvedTotal = useMemo(
    () => puzzles.filter((p) => p.solvedByUser || user?.solvedPuzzleIds.includes(p.id)).length,
    [puzzles, user],
  );
  const unlockedTotal = useMemo(() => puzzles.filter((p) => p.isUnlocked !== false).length, [puzzles]);

  const userXp = user?.xp ?? 0;
  const currentTier =
    user?.role === 'admin' || userXp >= 2200
      ? 'Master'
      : userXp >= 1000
        ? 'Advanced'
        : userXp >= 300
          ? 'Intermediate'
          : 'Beginner';
  const nextTier = TIER_THRESHOLDS.find((t) => t.xp > userXp) || null;
  const nextTierProgress = nextTier ? Math.min(100, Math.round((userXp / nextTier.xp) * 100)) : 100;

  const solvedInView = arenaItems.filter(
    (item) => item.solvedByUser || user?.solvedPuzzleIds.includes(item.id),
  ).length;

  function handleSelectItem(id: string) {
    onSelectPuzzle(id);
    setAnswerInput('');
    setFeedback(null);
    setViewMode('workbench');
  }

  function handleEnterCategory(categoryName: string) {
    setCategoryFilter(categoryName);
    setDifficultyFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
    setSearch('');
    const catPuzzles = puzzles.filter(
      (p) => (p.canonicalCategory || p.category) === categoryName || p.category === categoryName,
    );
    const firstUnsolved =
      catPuzzles.find((p) => p.isUnlocked !== false && !(p.solvedByUser || user?.solvedPuzzleIds.includes(p.id))) ||
      catPuzzles[0];
    if (firstUnsolved) {
      onSelectPuzzle(firstUnsolved.id);
    }
    setAnswerInput('');
    setFeedback(null);
    setViewMode('workbench');
  }

  function handleResetFilters() {
    setSearch('');
    setDifficultyFilter('all');
    setCategoryFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
  }

  async function handleRevealHint() {
    if (!activePuzzle) return;
    if (!user) {
      onNavigate('login');
      return;
    }
    if (hintsUsedCount >= totalHints || !isUnlocked) return;

    setHintLoading(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{
        hintsRevealed: number;
        hints: string[];
        adjustedXpReward: number;
      }>(`/api/puzzles/${activePuzzle.id}/hint`, {
        method: 'POST',
      });
      setHintsByPuzzle((prev) => ({ ...prev, [activePuzzle.id]: res.hints }));
      setHintsUsedOverride((prev) => ({ ...prev, [activePuzzle.id]: res.hintsRevealed }));
      setAdjustedXpOverride((prev) => ({ ...prev, [activePuzzle.id]: res.adjustedXpReward }));
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not unlock progressive hint.',
      });
    } finally {
      setHintLoading(false);
    }
  }

  async function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!activePuzzle) return;
    if (!user) {
      onNavigate('login');
      return;
    }
    if (!isUnlocked) {
      setFeedback({
        ok: false,
        text: `Earn ${activePuzzle.requiredXpToUnlock} XP to unlock ${activePuzzle.difficulty} challenges.`,
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{
        correct: boolean;
        alreadySolved?: boolean;
        xpAwarded?: number;
        newBadges?: string[];
        feedback: string;
        solutionExplanation?: string;
        stepByStepSolution?: string[];
        user: UserProfile;
      }>(`/api/puzzles/${activePuzzle.id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ answer: answerInput, elapsedSeconds }),
      });

      onUserUpdated(res.user);
      setFeedback({
        ok: res.correct,
        text: res.feedback,
        xpAwarded: res.xpAwarded,
        newBadges: res.newBadges,
      });
      if (res.correct && res.solutionExplanation) {
        setSolutionByPuzzle((prev) => ({
          ...prev,
          [activePuzzle.id]: {
            explanation: res.solutionExplanation!,
            steps: res.stepByStepSolution || [],
          },
        }));
      }
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Verification failed.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevealSolution() {
    if (!activePuzzle) return;
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      const res = await apiRequest<{
        solutionExplanation: string;
        stepByStepSolution?: string[];
      }>(`/api/puzzles/${activePuzzle.id}/reveal-solution`, { method: 'POST' });
      setSolutionByPuzzle((prev) => ({
        ...prev,
        [activePuzzle.id]: {
          explanation: res.solutionExplanation,
          steps: res.stepByStepSolution || [],
        },
      }));
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Could not load solution.' });
    }
  }

  function runTerminalCommand(rawCmd: string) {
    if (!activePuzzle?.terminalSim) return;
    const cmd = rawCmd.trim();
    if (!cmd) return;
    setTerminalCmd('');

    if (cmd === 'clear') {
      setTerminalLog([]);
      return;
    }

    const sim = activePuzzle.terminalSim;
    let output = sim.commands[cmd];

    if (!output && cmd === 'ls -al' && sim.commands['ls -la']) {
      output = sim.commands['ls -la'];
    }
    if (!output && cmd === 'help') {
      const baseCmds = Object.keys(sim.commands).map((k) => k.split(' ')[0]);
      const uniqueBase = Array.from(new Set([...baseCmds, 'clear', 'help']));
      output = `Permitted sandbox commands: ${uniqueBase.join(', ')}\nTip: Check standard flags (like ls -la) or inspect listed filenames with cat.`;
    }
    if (!output) {
      output = `bash: ${cmd}: command or path unavailable in simulated sandbox. Type 'help' for permitted diagnostics.`;
    }

    setTerminalLog((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, command: cmd, output },
    ]);
  }

  return (
    <div className="space-y-6">
      {/* Arena Command Header */}
      <div className="cq-surface rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">
            {mode === 'ctf'
              ? 'Capture The Flag Competition Arena'
              : 'Zero-to-Master Interactive Challenge Engine'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-1 flex items-center gap-3">
            {mode === 'ctf' ? (
              <Flag className="w-7 h-7 text-[#00F5A0]" />
            ) : (
              <Puzzle className="w-7 h-7 text-[#00CFFF]" />
            )}
            <span>{mode === 'ctf' ? 'CTF Challenge Arena' : 'Interactive Puzzle Arena'}</span>
          </h1>
          <p className="text-sm text-[#9AA9BE] mt-1.5">
            {mode === 'ctf'
              ? 'Inspect packet dumps, XOR payloads, forensic timelines, and memory traces to capture verified flags.'
              : `Master ${puzzles.length} server-verified challenges across 10 domains and 11 interactive formats.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {mode === 'puzzles' && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#05080F] border border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('hub')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'hub'
                    ? 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F]'
                    : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Category Hub</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('workbench')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'workbench'
                    ? 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F]'
                    : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Workbench</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'history'
                    ? 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F]'
                    : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>History</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-4 bg-[#05080F] border border-slate-800 rounded-xl px-4 py-2.5">
            <div>
              <p className="text-[10px] text-[#9AA9BE] font-mono">SOLVED</p>
              <p className="text-sm font-display font-bold text-[#F5F8FF] tabular-nums">
                {mode === 'ctf' ? `${solvedInView} / ${arenaItems.length}` : `${solvedTotal} / ${puzzles.length}`}
              </p>
            </div>
            <div className="h-7 w-px bg-slate-800" />
            <div>
              <p className="text-[10px] text-[#9AA9BE] font-mono">TIER</p>
              <p className="text-sm font-display font-bold text-[#00F5A0]">{currentTier}</p>
            </div>
          </div>

          {mode === 'ctf' && (
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#7867FF]/15 border border-[#7867FF]/35 text-xs font-semibold text-[#7867FF] hover:text-[#F5F8FF] transition-colors cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Rankings</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── CATEGORY HUB VIEW ──────────────────────────────────────────────── */}
      {mode === 'puzzles' && viewMode === 'hub' && (
        <div className="space-y-6">
          {/* Tier Unlock Progress & Arena Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 p-5 rounded-2xl cq-surface space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono uppercase tracking-wider text-[#00CFFF]">
                  XP Tier Progression
                </p>
                <span className="text-xs font-mono text-[#00F5A0] tabular-nums">{userXp} XP</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {TIER_THRESHOLDS.map((t) => {
                  const unlocked = user?.role === 'admin' || userXp >= t.xp;
                  return (
                    <span
                      key={t.tier}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono ${
                        unlocked
                          ? 'bg-[#00F5A0]/10 border-[#00F5A0]/35 text-[#00F5A0]'
                          : 'bg-[#05080F] border-slate-800 text-slate-400'
                      }`}
                    >
                      {unlocked ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>{t.tier}</span>
                      <span className="opacity-75">({t.xp === 0 ? 'Open' : `${t.xp} XP`})</span>
                    </span>
                  );
                })}
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-[#9AA9BE]">
                  <span>
                    {nextTier
                      ? `Next Tier: ${nextTier.tier} (${nextTier.xp - userXp} XP remaining)`
                      : 'All Difficulty Tiers Unlocked'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {unlockedTotal}/{puzzles.length} available
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#05080F] border border-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] transition-all duration-300"
                    style={{ width: `${nextTierProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Daily Challenge Spotlight */}
            {dailyPuzzle && (
              <div className="lg:col-span-3 p-5 rounded-2xl cq-surface border border-[#00F5A0]/30 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[#00F5A0] uppercase">
                      <Flame className="w-3.5 h-3.5" />
                      Daily Challenge
                    </span>
                    <span className="font-mono text-[#00F5A0] tabular-nums">+{dailyPuzzle.xpReward} XP</span>
                  </div>
                  <h3 className="text-sm font-display font-bold text-[#F5F8FF] line-clamp-1">
                    {dailyPuzzle.title}
                  </h3>
                  <p className="text-xs text-[#9AA9BE] line-clamp-2">{dailyPuzzle.description}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                  <span className="text-[11px] font-mono text-[#9AA9BE]">
                    {dailyPuzzle.difficulty} · {dailyPuzzle.estimatedMinutes}m
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectItem(dailyPuzzle.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00F5A0] text-[#05080F] hover:brightness-110 cursor-pointer"
                  >
                    <span>{dailyPuzzle.solvedByUser ? 'Review' : 'Solve'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Weekly Challenge Spotlight */}
            {weeklyPuzzle && (
              <div className="lg:col-span-4 p-5 rounded-2xl cq-surface border border-[#7867FF]/35 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[#7867FF] uppercase">
                      <Calendar className="w-3.5 h-3.5" />
                      Weekly Operation
                    </span>
                    <span className="font-mono text-[#00CFFF] tabular-nums">+{weeklyPuzzle.xpReward} XP</span>
                  </div>
                  <h3 className="text-sm font-display font-bold text-[#F5F8FF] line-clamp-1">
                    {weeklyPuzzle.title}
                  </h3>
                  <p className="text-xs text-[#9AA9BE] line-clamp-2">{weeklyPuzzle.description}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                  <span className="text-[11px] font-mono text-[#9AA9BE] flex items-center gap-1.5">
                    {weeklyPuzzle.isUnlocked === false && <Lock className="w-3 h-3 text-amber-300" />}
                    <span>
                      {weeklyPuzzle.difficulty}
                      {weeklyPuzzle.isTimed ? ' · Timed' : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectItem(weeklyPuzzle.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7867FF]/20 border border-[#7867FF]/45 text-[#F5F8FF] hover:bg-[#7867FF]/30 cursor-pointer"
                  >
                    <span>{weeklyPuzzle.solvedByUser ? 'Review' : 'Launch'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 10 Category Mastery Cards */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
                  10 Cybersecurity Training Categories
                </h2>
                <p className="text-xs text-[#9AA9BE]">
                  Select any domain card to drill into its interactive puzzle queue, or study the linked curriculum lesson first.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleResetFilters();
                  setViewMode('workbench');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-semibold text-[#00CFFF] hover:border-[#00CFFF]/60 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Browse All {puzzles.length} Challenges</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {categories.map((cat) => {
                const badgeCls =
                  CATEGORY_BADGE_STYLES[cat.category] || 'text-[#00CFFF] border-slate-700 bg-slate-900';
                return (
                  <div
                    key={cat.category}
                    className="p-5 rounded-2xl cq-surface cq-card-hover flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${badgeCls}`}
                          >
                            <CategoryIcon category={cat.category} className="w-5 h-5" />
                          </span>
                          <div>
                            <p className="text-[11px] font-mono text-[#9AA9BE]">
                              STAGE {String(cat.stageOrder).padStart(2, '0')}
                            </p>
                            <h3 className="text-base font-display font-bold text-[#F5F8FF]">
                              {cat.category}
                            </h3>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#00F5A0] tabular-nums">
                          {cat.masteryPercent}%
                        </span>
                      </div>

                      <p className="text-xs text-[#9AA9BE] leading-relaxed">{cat.description}</p>

                      {/* Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#9AA9BE] tabular-nums">
                          <span>
                            {cat.solvedPuzzles} / {cat.totalPuzzles} solved
                          </span>
                          <span>{cat.unlockedPuzzles} unlocked</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#05080F] border border-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] transition-all duration-300"
                            style={{ width: `${cat.masteryPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Difficulty Mix */}
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-[#05080F] border border-slate-800 text-emerald-300">
                          B: {cat.difficultyBreakdown.Beginner}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#05080F] border border-slate-800 text-[#00CFFF]">
                          I: {cat.difficultyBreakdown.Intermediate}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#05080F] border border-slate-800 text-amber-300">
                          A: {cat.difficultyBreakdown.Advanced}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#05080F] border border-slate-800 text-[#7867FF]">
                          M: {cat.difficultyBreakdown.Master}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => onOpenLesson(cat.relatedLessonId)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#9AA9BE] hover:text-[#F5F8FF] cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#00CFFF]" />
                        <span>Study Lesson</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEnterCategory(cat.category)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
                      >
                        <span>Open Puzzles</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Puzzle Attempts Preview */}
          {attempts.length > 0 && (
            <div className="p-6 rounded-2xl cq-surface space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-display font-bold text-[#F5F8FF] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#00CFFF]" />
                  <span>Recent Puzzle Activity</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setViewMode('history')}
                  className="text-xs font-semibold text-[#00CFFF] hover:underline cursor-pointer"
                >
                  View Full History
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {attempts.slice(0, 4).map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => handleSelectItem(att.puzzleId)}
                    className="p-3.5 rounded-xl bg-[#05080F] border border-slate-800 hover:border-slate-700 text-left space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#00CFFF]">{att.puzzleCode}</span>
                      <span className={att.isCorrect ? 'text-[#00F5A0]' : 'text-red-300'}>
                        {att.isCorrect ? `+${att.xpAwarded} XP` : 'Retry'}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#F5F8FF] truncate">{att.puzzleTitle}</p>
                    <p className="text-[11px] text-[#9AA9BE]">
                      {att.difficulty} · {formatDuration(att.elapsedSeconds)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── COMPLETION HISTORY VIEW ────────────────────────────────────────── */}
      {mode === 'puzzles' && viewMode === 'history' && (
        <div className="p-6 rounded-2xl cq-surface space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
                Puzzle Completion & Attempt History
              </h2>
              <p className="text-xs text-[#9AA9BE]">
                Server-logged submissions with hint deductions and solve timing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Category Hub</span>
            </button>
          </div>

          {!user ? (
            <div className="p-8 rounded-xl bg-[#05080F] border border-slate-800 text-center space-y-3">
              <p className="text-sm text-[#F5F8FF] font-medium">
                Sign in to track your puzzle attempt timeline and XP payouts.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] cursor-pointer"
              >
                Sign In
              </button>
            </div>
          ) : attempts.length === 0 ? (
            <p className="text-xs text-[#9AA9BE] py-6">
              No submissions recorded yet. Solve your first challenge in the Workbench to populate your history.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[#9AA9BE] border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Challenge</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Tier</th>
                    <th className="py-2.5 pr-4">Outcome</th>
                    <th className="py-2.5 pr-4 text-right">Hints</th>
                    <th className="py-2.5 pr-4 text-right">Time</th>
                    <th className="py-2.5 pr-4 text-right">XP</th>
                    <th className="py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {attempts.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => handleSelectItem(a.puzzleId)}
                      className="hover:bg-[#05080F]/70 cursor-pointer"
                    >
                      <td className="py-3 pr-4">
                        <span className="font-mono text-[#00CFFF] mr-2">{a.puzzleCode}</span>
                        <span className="text-[#F5F8FF] font-medium">{a.puzzleTitle}</span>
                      </td>
                      <td className="py-3 pr-4 text-[#9AA9BE]">{a.category}</td>
                      <td className="py-3 pr-4 text-slate-300">{a.difficulty}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`font-mono font-semibold ${
                            a.isCorrect ? 'text-[#00F5A0]' : 'text-red-300'
                          }`}
                        >
                          {a.isCorrect ? 'VERIFIED' : 'INCORRECT'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#9AA9BE]">
                        {a.hintsUsed}/3
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#9AA9BE]">
                        {formatDuration(a.elapsedSeconds)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#00F5A0] font-semibold">
                        +{a.xpAwarded}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-400">
                        {a.createdAt.slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── WORKBENCH VIEW (OR CTF ARENA) ──────────────────────────────────── */}
      {(mode === 'ctf' || viewMode === 'workbench') && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="p-4 rounded-2xl cq-surface space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {mode === 'puzzles' && (
                  <button
                    type="button"
                    onClick={() => setViewMode('hub')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs font-medium text-[#F5F8FF] hover:border-[#00CFFF]/60 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All 10 Categories</span>
                  </button>
                )}
                <span className="text-xs font-mono text-[#9AA9BE] tabular-nums">
                  Showing {arenaItems.length} challenge{arenaItems.length === 1 ? '' : 's'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs text-[#9AA9BE] hover:text-[#00F5A0] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filters</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#9AA9BE] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, title, topic..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              >
                <option value="all">All 10 Categories</option>
                {CANONICAL_CATEGORY_NAMES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              >
                <option value="all">All Difficulty Tiers</option>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              >
                <option value="all">All 11 Formats</option>
                {CHALLENGE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'unlocked' | 'solved' | 'unsolved' | 'timed')
                }
                className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              >
                <option value="all">All Statuses</option>
                <option value="unlocked">Unlocked Only</option>
                <option value="unsolved">Unsolved</option>
                <option value="solved">Solved</option>
                <option value="timed">Timed Challenges</option>
              </select>
            </div>
          </div>

          {/* Main Split: Challenge Queue + Active Workbench */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-2.5 max-h-[760px] overflow-y-auto pr-1">
              {arenaItems.length === 0 ? (
                <div className="p-6 rounded-2xl cq-surface text-xs text-[#9AA9BE]">
                  No challenges match the active filters.
                </div>
              ) : (
                arenaItems.map((item) => {
                  const solved = Boolean(item.solvedByUser || user?.solvedPuzzleIds.includes(item.id));
                  const unlocked = item.isUnlocked !== false;
                  const selected = activePuzzle?.id === item.id;
                  const displayCat = item.canonicalCategory || item.category;
                  const catClass =
                    CATEGORY_BADGE_STYLES[displayCat] || 'text-[#00CFFF] border-slate-700 bg-slate-900';
                  const itemAdjustedXp = adjustedXpOverride[item.id] ?? item.adjustedXpReward ?? item.xpReward;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0D1728] border-[#00F5A0]/60 shadow-[0_0_24px_-10px_rgba(0,245,160,0.45)]'
                          : unlocked
                            ? 'bg-[#0A1220] border-slate-800/90 hover:border-slate-700'
                            : 'bg-[#070B14] border-slate-900/90 opacity-75 hover:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[#00CFFF] flex items-center gap-1.5">
                          <span>{item.code}</span>
                          {item.isDaily && (
                            <span className="px-1.5 py-0.5 rounded bg-[#00F5A0]/15 text-[#00F5A0] text-[10px]">
                              DAILY
                            </span>
                          )}
                          {item.isWeekly && (
                            <span className="px-1.5 py-0.5 rounded bg-[#7867FF]/20 text-[#7867FF] text-[10px]">
                              WEEKLY
                            </span>
                          )}
                          {item.isTimed && <Clock className="w-3 h-3 text-amber-300" />}
                        </span>
                        <span className="font-mono text-[#00F5A0] tabular-nums font-semibold">
                          +{itemAdjustedXp} XP
                        </span>
                      </div>
                      <p className="text-sm font-display font-semibold text-[#F5F8FF] mt-1.5 flex items-center justify-between gap-2">
                        <span className="truncate">{item.title}</span>
                        {solved ? (
                          <CheckCircle2 className="w-4 h-4 text-[#00F5A0] shrink-0" />
                        ) : !unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        ) : null}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-medium truncate ${catClass}`}>
                          {displayCat}
                        </span>
                        <span className="text-[11px] font-mono text-[#9AA9BE] shrink-0">
                          {item.difficulty}
                          {!unlocked && item.requiredXpToUnlock ? ` · ${item.requiredXpToUnlock}XP` : ''}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Active Challenge Workbench */}
            <div className="lg:col-span-8">
              {activePuzzle ? (
                <div className="p-6 sm:p-8 rounded-2xl cq-surface space-y-6">
                  {/* Top Title & Telemetry */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA9BE]">
                        <span className="font-mono text-[#00CFFF]">{activePuzzle.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activePuzzle.canonicalCategory || activePuzzle.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activePuzzle.subtopic}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#F5F8FF] font-medium">{activePuzzle.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activePuzzle.challengeType}</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-display font-bold text-[#F5F8FF] flex items-center gap-2.5">
                        {activePuzzle.isCtf ? (
                          <Flag className="w-5 h-5 text-[#00F5A0] shrink-0" />
                        ) : (
                          <Puzzle className="w-5 h-5 text-[#00CFFF] shrink-0" />
                        )}
                        <span>{activePuzzle.title}</span>
                      </h2>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-800 text-right">
                        <p className="text-[10px] font-mono text-[#9AA9BE] flex items-center justify-end gap-1">
                          <Clock className="w-3 h-3 text-[#00CFFF]" />
                          <span>{activePuzzle.isTimed ? 'TIMED' : `EST ${activePuzzle.estimatedMinutes}M`}</span>
                        </p>
                        <p className="text-sm font-mono font-bold text-[#F5F8FF] tabular-nums">
                          {formatDuration(elapsedSeconds)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-mono font-bold text-[#00F5A0] tabular-nums">
                          +{currentAdjustedXp} XP
                          {currentAdjustedXp < activePuzzle.xpReward && (
                            <span className="text-xs text-slate-500 line-through ml-1.5">
                              {activePuzzle.xpReward}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#9AA9BE] tabular-nums">
                          {isSolved ? 'Verified Complete' : `${activePuzzle.solveCount ?? 0} solves`}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Lock Gate */}
                  {!isUnlocked ? (
                    <div className="p-6 rounded-2xl bg-[#05080F] border border-amber-400/35 space-y-4">
                      <div className="flex items-start gap-3">
                        <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                        <div className="space-y-1.5">
                          <h3 className="text-base font-display font-bold text-[#F5F8FF]">
                            {activePuzzle.difficulty} Tier Locked
                          </h3>
                          <p className="text-xs text-[#9AA9BE] leading-relaxed">
                            This {activePuzzle.difficulty} challenge unlocks at{' '}
                            <span className="font-mono text-amber-300 font-semibold">
                              {activePuzzle.requiredXpToUnlock} XP
                            </span>
                            . Your current balance is{' '}
                            <span className="font-mono text-[#00F5A0] font-semibold">{userXp} XP</span> (
                            {Math.max(0, (activePuzzle.requiredXpToUnlock || 0) - userXp)} XP needed).
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('unlocked');
                            setDifficultyFilter('all');
                          }}
                          className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] cursor-pointer"
                        >
                          Filter to Unlocked Challenges
                        </button>
                        {activePuzzle.relatedLessonId && (
                          <button
                            type="button"
                            onClick={() => onOpenLesson(activePuzzle.relatedLessonId!)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0A1220] border border-slate-700 text-[#F5F8FF] hover:border-[#00CFFF]/60 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#00CFFF]" />
                            <span>Earn XP in Related Lesson</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="p-4 rounded-xl bg-[#05080F] border border-slate-800 text-xs text-[#9AA9BE]">
                        <span className="font-semibold text-[#F5F8FF] mr-1.5">Learning Objective:</span>
                        {activePuzzle.learningObjective}
                      </div>

                      <p className="text-sm text-slate-200 leading-relaxed">{activePuzzle.description}</p>

                      {activePuzzle.artifact && (
                        <div>
                          <p className="text-xs font-mono uppercase tracking-wider text-[#00CFFF] mb-2">
                            Challenge Artifact / Telemetry
                          </p>
                          <CodeHighlighter code={activePuzzle.artifact} />
                        </div>
                      )}

                      {/* Interactive Linux Terminal Simulation */}
                      {activePuzzle.terminalSim && (
                        <div className="rounded-2xl bg-[#05080F] border border-[#00F5A0]/30 overflow-hidden">
                          <div className="px-4 py-2.5 bg-[#0A1220] border-b border-slate-800 flex items-center justify-between gap-2">
                            <span className="text-xs font-mono text-[#00F5A0] flex items-center gap-2">
                              <Terminal className="w-3.5 h-3.5" />
                              <span>
                                Interactive Shell · {activePuzzle.terminalSim.hostname}:
                                {activePuzzle.terminalSim.cwd}
                              </span>
                            </span>
                            <div className="flex items-center gap-1.5">
                              {['help', 'pwd', 'ls', 'clear'].map((quick) => (
                                <button
                                  key={quick}
                                  type="button"
                                  onClick={() => runTerminalCommand(quick)}
                                  className="px-2 py-0.5 rounded bg-[#05080F] border border-slate-700 text-[10px] font-mono text-[#9AA9BE] hover:text-[#00F5A0] cursor-pointer"
                                >
                                  {quick}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="p-4 font-mono text-xs space-y-3 max-h-64 overflow-y-auto">
                            {terminalLog.length === 0 ? (
                              <p className="text-slate-400">
                                Sandbox shell ready. Type a command below (start with{' '}
                                <span className="text-[#00CFFF]">help</span> or{' '}
                                <span className="text-[#00CFFF]">ls</span>).
                              </p>
                            ) : (
                              terminalLog.map((entry) => (
                                <div key={entry.id} className="space-y-1">
                                  <p className="text-[#00F5A0]">
                                    {activePuzzle.terminalSim!.hostname}:{activePuzzle.terminalSim!.cwd}${' '}
                                    <span className="text-[#F5F8FF]">{entry.command}</span>
                                  </p>
                                  <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed">
                                    {entry.output}
                                  </pre>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="px-4 py-2.5 border-t border-slate-800/80 flex items-center gap-2 font-mono text-xs">
                            <span className="text-[#00F5A0] shrink-0">
                              {activePuzzle.terminalSim.hostname}:{activePuzzle.terminalSim.cwd}$
                            </span>
                            <input
                              type="text"
                              value={terminalCmd}
                              onChange={(e) => setTerminalCmd(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  runTerminalCommand(terminalCmd);
                                }
                              }}
                              placeholder="Type command and press Enter..."
                              className="flex-1 bg-transparent text-[#F5F8FF] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => runTerminalCommand(terminalCmd)}
                              className="px-2.5 py-1 rounded bg-[#00F5A0]/15 border border-[#00F5A0]/40 text-[#00F5A0] text-[11px] cursor-pointer"
                            >
                              Run
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Answer Submission Form */}
                      <form onSubmit={handleSubmitAnswer} className="space-y-4">
                        {activePuzzle.options && activePuzzle.options.length > 0 ? (
                          <div className="space-y-2">
                            <p className="text-xs font-medium text-[#9AA9BE]">Select the accurate answer:</p>
                            {activePuzzle.options.map((opt) => (
                              <label
                                key={opt}
                                className={`flex items-start gap-3 p-3.5 rounded-xl border text-sm cursor-pointer transition-colors ${
                                  answerInput === opt
                                    ? 'bg-[#00F5A0]/10 border-[#00F5A0]/50 text-[#F5F8FF]'
                                    : 'bg-[#05080F] border-slate-800 text-slate-300 hover:border-slate-700'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`puzzle-${activePuzzle.id}`}
                                  value={opt}
                                  checked={answerInput === opt}
                                  onChange={(e) => setAnswerInput(e.target.value)}
                                  className="mt-1 accent-[#00F5A0]"
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <div>
                            <label className="block text-xs font-medium text-[#9AA9BE] mb-1.5">
                              {activePuzzle.isCtf ? 'Flag Submission' : 'Your Answer'}
                            </label>
                            <input
                              type="text"
                              value={answerInput}
                              onChange={(e) => setAnswerInput(e.target.value)}
                              placeholder={activePuzzle.inputPlaceholder || 'Enter your answer...'}
                              className="w-full px-4 py-3 rounded-xl bg-[#05080F] border border-slate-700 text-sm font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                            />
                          </div>
                        )}

                        {feedback && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={`p-4 rounded-xl border text-xs space-y-2 ${
                              feedback.ok
                                ? 'bg-[#00F5A0]/12 border-[#00F5A0]/40 text-[#00F5A0]'
                                : 'bg-red-500/10 border-red-500/35 text-red-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 font-medium">
                              {feedback.ok && <Sparkles className="w-4 h-4 shrink-0" />}
                              <span>{feedback.text}</span>
                            </div>
                            {feedback.ok && feedback.newBadges && feedback.newBadges.length > 0 && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <Award className="w-3.5 h-3.5 text-[#7867FF]" />
                                <span className="text-[#F5F8FF]">New Achievement Unlocked!</span>
                              </div>
                            )}
                          </motion.div>
                        )}

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="submit"
                            disabled={submitting || !answerInput.trim()}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
                          >
                            <Send className="w-4 h-4" />
                            <span>
                              {submitting
                                ? 'Verifying...'
                                : activePuzzle.isCtf
                                  ? 'Submit Flag'
                                  : 'Submit Answer'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={handleRevealHint}
                            disabled={hintLoading || hintsUsedCount >= totalHints}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#05080F] border border-slate-700 text-[#00CFFF] hover:border-[#00CFFF]/50 disabled:opacity-50 cursor-pointer"
                          >
                            <Lightbulb className="w-4 h-4" />
                            <span>
                              {hintLoading
                                ? 'Unlocking...'
                                : hintsUsedCount >= totalHints
                                  ? `All ${totalHints} Hints Revealed`
                                  : `Reveal Hint (${hintsUsedCount + 1}/${totalHints}, -10% XP)`}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onAskAiForHint(
                                activePuzzle,
                                feedback && !feedback.ok ? answerInput : undefined,
                              )
                            }
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#05080F] border border-slate-700 text-[#F5F8FF] hover:border-[#00F5A0]/50 cursor-pointer"
                          >
                            <Bot className="w-4 h-4 text-[#00F5A0]" />
                            <span>Ask AI Tutor</span>
                          </button>

                          {!activeSolution && (
                            <button
                              type="button"
                              onClick={handleRevealSolution}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#9AA9BE] hover:text-[#F5F8FF] cursor-pointer"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                              <span>Show Walkthrough</span>
                            </button>
                          )}
                        </div>
                      </form>

                      {/* Progressive Hints */}
                      {activeHints.length > 0 && (
                        <div className="space-y-2 pt-3 border-t border-slate-800/80">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-[#00CFFF]">
                              Progressive Hints ({hintsUsedCount}/{totalHints})
                            </span>
                            <span className="text-[#9AA9BE]">
                              Current XP reward: +{currentAdjustedXp} XP (min 70% floor)
                            </span>
                          </div>
                          {activeHints.map((hintText, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-[#00CFFF]/10 border border-[#00CFFF]/25 text-xs text-sky-200"
                            >
                              <span className="font-mono font-semibold mr-2">Hint {idx + 1}:</span>
                              {hintText}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Solution & Step-by-Step Walkthrough */}
                      {activeSolution && (
                        <div className="p-5 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/30 space-y-3">
                          <p className="text-xs font-mono font-semibold text-[#00F5A0] uppercase">
                            Verified Solution & Step-by-Step Walkthrough
                          </p>
                          <p className="text-xs text-emerald-100/95 leading-relaxed">{activeSolution}</p>
                          {activeSteps.length > 0 && (
                            <ol className="space-y-1.5 pt-2 border-t border-[#00F5A0]/20">
                              {activeSteps.map((step, idx) => (
                                <li key={idx} className="text-xs text-slate-200 flex items-start gap-2">
                                  <span className="font-mono text-[#00F5A0] font-semibold shrink-0">
                                    {idx + 1}.
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {/* Related Lesson, Next Recommended Challenge & Links */}
                  <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {activePuzzle.relatedLessonId && (
                        <button
                          type="button"
                          onClick={() => onOpenLesson(activePuzzle.relatedLessonId!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs font-medium text-[#00CFFF] hover:border-[#00CFFF]/60 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Study Related Lesson</span>
                        </button>
                      )}
                      {activePuzzle.relatedIds.slice(0, 3).map((rid) => {
                        const rel = puzzles.find((p) => p.id === rid);
                        if (!rel) return null;
                        return (
                          <button
                            key={rid}
                            type="button"
                            onClick={() => handleSelectItem(rel.id)}
                            className="text-xs font-medium text-[#9AA9BE] hover:text-[#00CFFF] hover:underline cursor-pointer"
                          >
                            {rel.code}
                          </button>
                        );
                      })}
                    </div>

                    {activePuzzle.nextPuzzleId && (() => {
                      const nextPuz = puzzles.find((p) => p.id === activePuzzle.nextPuzzleId);
                      if (!nextPuz) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => handleSelectItem(nextPuz.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00F5A0]/15 border border-[#00F5A0]/40 text-xs font-semibold text-[#00F5A0] hover:bg-[#00F5A0]/25 cursor-pointer"
                        >
                          <span>Next: {nextPuz.code}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ) : (
                <div className="p-10 rounded-2xl cq-surface text-center text-sm text-[#9AA9BE]">
                  Select a challenge from the list to begin.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
