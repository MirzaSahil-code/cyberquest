import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Megaphone,
  Puzzle,
  Sparkles,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  CircularProgressRing,
  CyberQuestLogo,
  StageIcon,
  TopicMasteryChart,
} from '../components/VisualWidgets';
import type {
  AchievementBadge,
  AnnouncementItem,
  AppPage,
  LessonTopic,
  PuzzleChallenge,
  StageDefinition,
  UserProfile,
} from '../types/cyberquest';

interface StudentDashboardProps {
  user: UserProfile | null;
  stages: StageDefinition[];
  lessons: LessonTopic[];
  puzzles: PuzzleChallenge[];
  badges: AchievementBadge[];
  announcements: AnnouncementItem[];
  onNavigate: (page: AppPage) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenPuzzle: (puzzleId: string) => void;
}

const DAILY_MOTIVATIONS = [
  'Defense starts with deep system understanding—trace one packet or log line further than yesterday.',
  'Great security engineers read error messages, protocols, and permissions before reaching for tools.',
  'Consistency compounds: one solved challenge a day builds unstoppable analytical intuition.',
];

export function StudentDashboard({
  user,
  stages,
  lessons,
  puzzles,
  badges,
  announcements,
  onNavigate,
  onOpenLesson,
  onOpenPuzzle,
}: StudentDashboardProps) {
  const completedLessons = user?.completedLessonIds || [];
  const solvedPuzzles = user?.solvedPuzzleIds || [];
  const learningHours = user ? (user.learningMinutes / 60).toFixed(1) : '0.0';
  const dailyPuzzle = puzzles.find((p) => p.isDaily) || puzzles[0];

  const totalCurriculumItems = lessons.length + puzzles.length;
  const totalDoneItems = completedLessons.length + solvedPuzzles.length;
  const overallMasteryPct =
    totalCurriculumItems > 0 ? Math.round((totalDoneItems / totalCurriculumItems) * 100) : 0;

  const stageMetrics = stages.map((stage) => {
    const stageLessons = lessons.filter((l) => l.stageOrder === stage.order);
    const stagePuzzles = puzzles.filter((p) => p.stageOrder === stage.order);
    const doneLessons = stageLessons.filter((l) => completedLessons.includes(l.id)).length;
    const donePuzzles = stagePuzzles.filter((p) => solvedPuzzles.includes(p.id)).length;
    const total = stageLessons.length + stagePuzzles.length;
    const done = doneLessons + donePuzzles;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return {
      order: stage.order,
      title: stage.title,
      done,
      total,
      pct,
    };
  });

  const unlockedMax = user?.unlockedStageOrder || 1;
  const candidateWeak = stageMetrics
    .filter((s) => s.order <= unlockedMax && s.total > 0)
    .sort((a, b) => a.pct - b.pct)[0];

  const nextLesson =
    lessons.find((l) => l.stageOrder <= unlockedMax && !completedLessons.includes(l.id)) || lessons[0];

  const earnedBadgeObjects = badges.filter((b) => user?.earnedBadges.includes(b.id));
  const dailyMotivation = DAILY_MOTIVATIONS[(user?.streak ?? 0) % DAILY_MOTIVATIONS.length];

  const recentActivity = [
    ...completedLessons.slice(-3).reverse().map((id) => {
      const l = lessons.find((item) => item.id === id);
      return {
        id: `les-${id}`,
        title: l ? `Completed Module: ${l.title}` : `Completed Lesson ${id}`,
        meta: l ? `Stage ${l.stageOrder} · +${l.xpReward} XP` : 'Curriculum Milestone',
        type: 'lesson' as const,
      };
    }),
    ...solvedPuzzles.slice(-3).reverse().map((id) => {
      const p = puzzles.find((item) => item.id === id);
      return {
        id: `puz-${id}`,
        title: p ? `Solved ${p.isCtf ? 'CTF' : 'Puzzle'}: ${p.title}` : `Solved Challenge ${id}`,
        meta: p ? `${p.code} · +${p.xpReward} XP` : 'Arena Verification',
        type: 'puzzle' as const,
      };
    }),
  ].slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Hero Operator Overview Banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="cq-surface rounded-2xl p-6 sm:p-8 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-72 h-72 rounded-full bg-[#00F5A0]/10 blur-[80px]"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-3.5">
              <CyberQuestLogo size="md" />
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#00E676]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{user ? `${user.rankTitle} · Level ${user.level}` : 'Guest Preview Mode'}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-0.5">
                  {user ? `Welcome back, ${user.name}` : 'CyberQuest Command Dashboard'}
                </h1>
              </div>
            </div>
            <p className="text-sm text-[#9AA9BE] leading-relaxed">{dailyMotivation}</p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {nextLesson && (
                <button
                  type="button"
                  onClick={() => onOpenLesson(nextLesson.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all cursor-pointer"
                >
                  <span>Continue: {nextLesson.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#05080F] border border-slate-700 text-[#F5F8FF] hover:border-[#00F5A0]/60 transition-colors cursor-pointer"
                >
                  Create Account to Save XP
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0 bg-[#05080F]/70 border border-slate-800/80 rounded-2xl p-5">
            <CircularProgressRing
              percent={overallMasteryPct}
              label={`${overallMasteryPct}%`}
              sublabel="Mastery"
            />
            <div className="space-y-1.5 text-xs">
              <p className="text-[#9AA9BE]">Unlocked Stage</p>
              <p className="text-lg font-display font-bold text-[#F5F8FF] tabular-nums">
                Stage {String(unlockedMax).padStart(2, '0')} <span className="text-[#9AA9BE] text-xs">/ 10</span>
              </p>
              <p className="font-mono text-[#00CFFF] tabular-nums">
                {totalDoneItems}/{totalCurriculumItems} objectives
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-2xl cq-surface cq-card-hover">
          <p className="text-xs text-[#9AA9BE]">Total XP</p>
          <p className="text-2xl font-display font-bold text-[#00F5A0] tabular-nums mt-1">
            {user?.xp ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">Level {user?.level ?? 1}</p>
        </div>

        <div className="p-4 rounded-2xl cq-surface cq-card-hover">
          <p className="text-xs text-[#9AA9BE]">Lessons Done</p>
          <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">
            {completedLessons.length}
            <span className="text-sm font-normal text-slate-500">/{lessons.length}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Stage {unlockedMax} active</p>
        </div>

        <div className="p-4 rounded-2xl cq-surface cq-card-hover">
          <p className="text-xs text-[#9AA9BE]">Challenges Solved</p>
          <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">
            {solvedPuzzles.length}
            <span className="text-sm font-normal text-slate-500">/{puzzles.length}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Puzzles & CTFs</p>
        </div>

        <div className="p-4 rounded-2xl cq-surface cq-card-hover">
          <p className="text-xs text-[#9AA9BE]">Active Streak</p>
          <p className="text-2xl font-display font-bold text-[#00CFFF] tabular-nums mt-1 inline-flex items-center gap-1.5">
            <Flame className="w-5 h-5" />
            <span>{user?.streak ?? 0}d</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Daily habit</p>
        </div>

        <div className="p-4 rounded-2xl cq-surface cq-card-hover">
          <p className="text-xs text-[#9AA9BE]">Learning Hours</p>
          <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">{learningHours}h</p>
          <p className="text-xs text-slate-500 mt-1">Verified study</p>
        </div>

        <div className="p-4 rounded-2xl cq-surface cq-card-hover">
          <p className="text-xs text-[#9AA9BE]">Accuracy</p>
          <p className="text-2xl font-display font-bold text-[#7867FF] tabular-nums mt-1">
            {user?.accuracyRate ?? 100}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Solve precision</p>
        </div>
      </div>

      {/* Main Split: Recommended Next Lesson + Daily Challenge + Focus */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">
                  Recommended Next Lesson
                </p>
                <h2 className="text-xl font-display font-bold text-[#F5F8FF] mt-1">
                  {nextLesson ? nextLesson.title : 'All Modules Completed'}
                </h2>
              </div>
              <span className="w-10 h-10 rounded-xl bg-[#05080F] border border-slate-800 flex items-center justify-center text-[#00F5A0]">
                {nextLesson ? <StageIcon order={nextLesson.stageOrder} className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
              </span>
            </div>

            {nextLesson && (
              <>
                <p className="text-sm text-[#9AA9BE] leading-relaxed">{nextLesson.summary}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#9AA9BE]">
                  <span className="font-mono text-[#F5F8FF]">Stage {nextLesson.stageOrder}</span>
                  <span aria-hidden="true">·</span>
                  <span>{nextLesson.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{nextLesson.estimatedMinutes} min</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#00F5A0]">+{nextLesson.xpReward} XP</span>
                </div>
              </>
            )}
          </div>

          {nextLesson && (
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onOpenLesson(nextLesson.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#00F5A0] text-[#05080F] hover:brightness-110 transition-all cursor-pointer"
              >
                <span>Open Lesson Module</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai-tutor')}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#05080F] border border-slate-700 text-[#F5F8FF] hover:border-[#00CFFF]/50 transition-colors cursor-pointer"
              >
                Ask AI Tutor
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {dailyPuzzle && (
            <div className="p-6 rounded-2xl cq-surface space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono uppercase tracking-wider text-[#00CFFF]">Daily Challenge</p>
                <Puzzle className="w-4 h-4 text-[#00CFFF]" />
              </div>
              <h3 className="text-base font-display font-bold text-[#F5F8FF]">{dailyPuzzle.title}</h3>
              <p className="text-xs text-[#9AA9BE] line-clamp-2">{dailyPuzzle.description}</p>
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-mono text-[#00F5A0] tabular-nums">
                  +{dailyPuzzle.xpReward} XP · {dailyPuzzle.difficulty}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenPuzzle(dailyPuzzle.id)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all cursor-pointer"
                >
                  {solvedPuzzles.includes(dailyPuzzle.id) ? 'Review Solution' : 'Attempt Challenge'}
                </button>
              </div>
            </div>
          )}

          {candidateWeak && (
            <div className="p-6 rounded-2xl cq-surface space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300">
                <AlertTriangle className="w-4 h-4" />
                <span>Priority Focus Area</span>
              </div>
              <h3 className="text-base font-display font-bold text-[#F5F8FF]">
                Stage {candidateWeak.order}: {candidateWeak.title}
              </h3>
              <p className="text-xs text-[#9AA9BE]">
                Current mastery is{' '}
                <span className="font-mono text-[#F5F8FF] tabular-nums">{candidateWeak.pct}%</span> (
                {candidateWeak.done}/{candidateWeak.total} items).
              </p>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="text-xs font-semibold text-[#00F5A0] hover:text-[#00CFFF] cursor-pointer"
              >
                Review Stage {candidateWeak.order} Material
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Chart + Breakdown + Achievements & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
                Stage-by-Stage Learning Analytics
              </h2>
              <p className="text-xs text-[#9AA9BE] mt-0.5">
                Hover bars to inspect stage completion across all 10 tiers
              </p>
            </div>
            <Target className="w-4 h-4 text-[#00CFFF]" />
          </div>

          <TopicMasteryChart
            data={stageMetrics.map((m) => ({
              label: `Stage ${m.order}: ${m.title}`,
              shortLabel: `S${String(m.order).padStart(2, '0')}`,
              completed: m.done,
              total: m.total,
              pct: m.pct,
            }))}
          />

          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            {stageMetrics.map((m) => (
              <div key={m.order} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F5F8FF] truncate pr-4">
                    <span className="font-mono text-[#00CFFF] mr-2">
                      {String(m.order).padStart(2, '0')}.
                    </span>
                    {m.title}
                  </span>
                  <span className="font-mono text-[#9AA9BE] tabular-nums shrink-0">
                    {m.done}/{m.total} ({m.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#05080F] overflow-hidden border border-slate-800/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] transition-all duration-300"
                    style={{ width: `${m.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Recent Activity Timeline */}
          <div className="p-6 rounded-2xl cq-surface space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#00F5A0]" />
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">Recent Activity</h2>
              </div>
              <span className="text-xs font-mono text-[#9AA9BE]">Timeline</span>
            </div>

            {recentActivity.length === 0 ? (
              <p className="text-xs text-[#9AA9BE]">
                Complete a lesson module or verify a puzzle flag to populate your learning timeline.
              </p>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((act) => (
                  <div key={act.id} className="flex items-start gap-3">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        act.type === 'lesson' ? 'text-[#00F5A0]' : 'text-[#00CFFF]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F5F8FF] truncate">{act.title}</p>
                      <p className="text-[11px] font-mono text-[#9AA9BE] mt-0.5">{act.meta}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Achievements */}
          <div className="p-6 rounded-2xl cq-surface space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-[#F5F8FF]">Achievement Showcase</h2>
              <button
                type="button"
                onClick={() => onNavigate('achievements')}
                className="text-xs font-semibold text-[#7867FF] hover:text-[#00CFFF] cursor-pointer"
              >
                View All
              </button>
            </div>

            {earnedBadgeObjects.length === 0 ? (
              <p className="text-xs text-[#9AA9BE]">
                Complete your first puzzle or module to unlock your initial CyberQuest crest.
              </p>
            ) : (
              <div className="space-y-3">
                {earnedBadgeObjects.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start gap-3 p-3 rounded-xl bg-[#05080F]/70 border border-[#7867FF]/25"
                  >
                    <Award className="w-4 h-4 text-[#7867FF] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#F5F8FF]">{b.title}</p>
                      <p className="text-[11px] text-[#9AA9BE] mt-0.5">{b.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Announcements */}
          <div className="p-6 rounded-2xl cq-surface space-y-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#00CFFF]" />
              <h2 className="text-base font-display font-bold text-[#F5F8FF]">Academy Bulletins</h2>
            </div>
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="pb-3 border-b border-slate-800/70 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9AA9BE]">
                    <span className="text-[#00CFFF] font-medium">{a.category}</span>
                    <span className="font-mono tabular-nums">{a.createdAt.slice(0, 10)}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#F5F8FF] mt-1">{a.title}</p>
                  <p className="text-xs text-[#9AA9BE] mt-1 leading-relaxed">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
