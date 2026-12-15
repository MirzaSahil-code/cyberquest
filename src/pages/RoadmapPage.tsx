import React from 'react';
import { ArrowRight, CheckCircle2, Lock, Unlock } from 'lucide-react';
import { motion } from 'motion/react';
import { StageIcon } from '../components/VisualWidgets';
import type { AppPage, LessonTopic, StageDefinition, UserProfile } from '../types/cyberquest';

interface RoadmapPageProps {
  stages: StageDefinition[];
  lessons: LessonTopic[];
  user: UserProfile | null;
  onOpenLesson: (lessonId: string) => void;
  onNavigate: (page: AppPage) => void;
}

export function RoadmapPage({ stages, lessons, user, onOpenLesson, onNavigate }: RoadmapPageProps) {
  const unlockedMax = user?.unlockedStageOrder ?? 1;
  const completedIds = user?.completedLessonIds ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">
            10-Stage Competency Progression
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-1">
            Zero to Master Cybersecurity Roadmap
          </h1>
          <p className="text-sm text-[#9AA9BE] mt-2">
            Follow the connected stage path from computer fundamentals to enterprise mastery. Stages unlock
            dynamically via XP milestones and prerequisite competency exams.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('exams')}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Examination Centre
        </button>
      </div>

      {/* Connected Path Timeline */}
      <div className="relative pl-6 sm:pl-10 space-y-5">
        {/* Vertical glowing connector rail */}
        <div
          aria-hidden="true"
          className="absolute left-3 sm:left-4 top-6 bottom-6 w-0.5 bg-gradient-to-b from-[#00F5A0] via-[#00CFFF]/60 to-[#7867FF]/30"
        />

        {stages.map((stage, idx) => {
          const isUnlocked = stage.order <= unlockedMax;
          const stageLessons = lessons.filter((l) => l.stageOrder === stage.order);
          const completedCount = stageLessons.filter((l) => completedIds.includes(l.id)).length;
          const allDone = stageLessons.length > 0 && completedCount === stageLessons.length;
          const pct = stageLessons.length > 0 ? Math.round((completedCount / stageLessons.length) * 100) : 0;

          return (
            <motion.div
              key={stage.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.03 }}
              className="relative"
            >
              {/* Node indicator on rail */}
              <div
                aria-hidden="true"
                className={`absolute -left-6 sm:-left-10 top-6 w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-all ${
                  allDone
                    ? 'bg-[#00F5A0] border-[#00F5A0] text-[#05080F] shadow-[0_0_20px_rgba(0,245,160,0.6)]'
                    : isUnlocked
                      ? 'bg-[#0D1728] border-[#00CFFF] text-[#00CFFF] shadow-[0_0_16px_rgba(0,207,255,0.4)]'
                      : 'bg-[#05080F] border-slate-700 text-slate-600'
                }`}
              >
                <StageIcon order={stage.order} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>

              <div
                className={`p-6 rounded-2xl border transition-all ${
                  isUnlocked
                    ? 'cq-surface cq-card-hover'
                    : 'bg-[#070B14] border-slate-900 opacity-80'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono font-semibold text-[#00F5A0]">
                        STAGE {String(stage.order).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      {allDone ? (
                        <span className="inline-flex items-center gap-1 text-[#00F5A0] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mastered
                        </span>
                      ) : isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-[#00CFFF] font-semibold">
                          <Unlock className="w-3.5 h-3.5" />
                          Active Stage
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#9AA9BE]">
                          <Lock className="w-3.5 h-3.5" />
                          Requires {stage.requiredXpToUnlock} XP & Stage {stage.order - 1} Competency
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-[#9AA9BE] font-mono tabular-nums">
                        {completedCount}/{stageLessons.length} modules ({pct}%)
                      </span>
                    </div>

                    <div>
                      <h2 className="text-xl font-display font-bold text-[#F5F8FF]">{stage.title}</h2>
                      <p className="text-sm text-[#9AA9BE] mt-1">{stage.description}</p>
                    </div>

                    <div className="h-1.5 max-w-md rounded-full bg-[#05080F] overflow-hidden border border-slate-800/80">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] to-[#00CFFF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <p className="text-xs text-[#9AA9BE] leading-relaxed pt-1">
                      <span className="text-[#F5F8FF] font-medium mr-2">Curriculum Scope:</span>
                      {stage.topics.join(' · ')}
                    </p>
                  </div>

                  <div className="lg:w-72 shrink-0 space-y-2">
                    {stageLessons.map((les) => {
                      const done = completedIds.includes(les.id);
                      return (
                        <button
                          key={les.id}
                          type="button"
                          disabled={!isUnlocked}
                          onClick={() => onOpenLesson(les.id)}
                          className={`w-full text-left p-3 rounded-xl border text-xs transition-colors flex items-center justify-between gap-2 ${
                            isUnlocked
                              ? 'bg-[#05080F] border-slate-800 hover:border-[#00F5A0]/55 text-[#F5F8FF] cursor-pointer'
                              : 'bg-[#05080F]/50 border-slate-900 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          <span className="truncate font-medium">{les.title}</span>
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-[#00F5A0] shrink-0" />
                          ) : isUnlocked ? (
                            <ArrowRight className="w-3.5 h-3.5 text-[#00CFFF] shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
