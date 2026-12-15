import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Clock, Lock, Search } from 'lucide-react';
import { StageIcon } from '../components/VisualWidgets';
import type { LessonTopic, StageDefinition, UserProfile } from '../types/cyberquest';

interface KnowledgeLibraryProps {
  stages: StageDefinition[];
  lessons: LessonTopic[];
  user: UserProfile | null;
  onOpenLesson: (lessonId: string) => void;
}

const STAGE_ACCENTS: Record<number, string> = {
  1: 'from-[#00F5A0]/20 via-[#0A1220] to-[#0D1728]',
  2: 'from-[#00CFFF]/20 via-[#0A1220] to-[#0D1728]',
  3: 'from-[#7867FF]/20 via-[#0A1220] to-[#0D1728]',
  4: 'from-[#00F5A0]/18 via-[#00CFFF]/10 to-[#0D1728]',
  5: 'from-[#00CFFF]/20 via-[#7867FF]/12 to-[#0D1728]',
  6: 'from-[#7867FF]/22 via-[#0A1220] to-[#0D1728]',
  7: 'from-[#00F5A0]/20 via-[#0A1220] to-[#0D1728]',
  8: 'from-[#00CFFF]/20 via-[#0A1220] to-[#0D1728]',
  9: 'from-[#7867FF]/22 via-[#0A1220] to-[#0D1728]',
  10: 'from-[#00F5A0]/22 via-[#7867FF]/15 to-[#0D1728]',
};

export function KnowledgeLibrary({ stages, lessons, user, onOpenLesson }: KnowledgeLibraryProps) {
  const [search, setSearch] = useState('');
  const [selectedStage, setSelectedStage] = useState<number | 'all'>('all');

  const unlockedMax = user?.unlockedStageOrder ?? 10;
  const completedIds = user?.completedLessonIds ?? [];

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lessons.filter((l) => {
      if (selectedStage !== 'all' && l.stageOrder !== selectedStage) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.terminology.some((t) => t.term.toLowerCase().includes(q))
      );
    });
  }, [lessons, search, selectedStage]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-[#00F5A0]">
          Structured 20-Part Learning Modules
        </p>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-1">
          Topic-Wise Knowledge Library
        </h1>
        <p className="text-sm text-[#9AA9BE] mt-2 max-w-2xl">
          Every topic module includes architectural internals, interactive diagrams, real-world breach analyses,
          CLI references, five tiers of exercises, common pitfalls, and interview Q&A.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#9AA9BE] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search topics, commands, or terminology..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D1728] border border-slate-800 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0A1220] border border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedStage('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              selectedStage === 'all' ? 'bg-[#0D1728] text-[#F5F8FF] border border-slate-700' : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
            }`}
          >
            All Stages
          </button>
          {stages.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedStage(s.order)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                selectedStage === s.order
                  ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/30'
                  : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
              }`}
            >
              S{s.order}
            </button>
          ))}
        </div>
      </div>

      {/* Lessons Grid */}
      {filteredLessons.length === 0 ? (
        <div className="p-10 rounded-2xl cq-surface text-center space-y-2">
          <BookOpen className="w-6 h-6 text-[#9AA9BE] mx-auto" />
          <p className="text-sm font-medium text-[#F5F8FF]">No matching curriculum modules</p>
          <p className="text-xs text-[#9AA9BE]">Clear your search filter or select another stage.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredLessons.map((lesson) => {
            const isCompleted = completedIds.includes(lesson.id);
            const locked = user ? lesson.stageOrder > unlockedMax : false;
            const gradient = STAGE_ACCENTS[lesson.stageOrder] || STAGE_ACCENTS[1];
            return (
              <div
                key={lesson.id}
                className="rounded-2xl cq-surface cq-card-hover overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Bespoke Stage Thumbnail Header */}
                  <div className={`px-6 py-4 bg-gradient-to-r ${gradient} border-b border-slate-800/80 flex items-center justify-between`}>
                    <div className="inline-flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-[#05080F]/90 border border-slate-700/80 flex items-center justify-center text-[#00F5A0]">
                        <StageIcon order={lesson.stageOrder} className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-mono text-[#F5F8FF]">
                        Stage {String(lesson.stageOrder).padStart(2, '0')} · {lesson.difficulty}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#00F5A0] tabular-nums">
                      +{lesson.xpReward} XP
                    </span>
                  </div>

                  <div className="p-6 space-y-3">
                    <h2 className="text-lg font-display font-bold text-[#F5F8FF]">{lesson.title}</h2>
                    <p className="text-sm text-[#9AA9BE] leading-relaxed">{lesson.summary}</p>
                    <div className="flex items-center gap-4 pt-1 text-xs text-[#9AA9BE]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#00CFFF]" />
                        {lesson.estimatedMinutes} min
                      </span>
                      <span>20 structured parts · 5 tiers</span>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-slate-800/80 bg-[#05080F]/45 flex items-center justify-between gap-3">
                  <div className="text-xs">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1.5 text-[#00F5A0] font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        Completed
                      </span>
                    ) : locked ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Lock className="w-3.5 h-3.5" />
                        Unlock Stage {lesson.stageOrder} first
                      </span>
                    ) : (
                      <span className="text-[#9AA9BE]">Ready to study</span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => onOpenLesson(lesson.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                      locked
                        ? 'bg-slate-900 text-slate-600 cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer'
                    }`}
                  >
                    <span>{isCompleted ? 'Review Module' : 'Open Module'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
