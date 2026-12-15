import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  Flag,
  Lock,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CyberHero3D } from '../components/CyberHero3D';
import {
  AnimatedCounter,
  CyberQuestLogo,
  CyberRobotAvatar,
  StageIcon,
} from '../components/VisualWidgets';
import type { AppPage, StageDefinition } from '../types/cyberquest';

interface LandingPageProps {
  stages: StageDefinition[];
  stats: {
    totalStages: number;
    totalLessons: number;
    totalPuzzles: number;
    totalExams: number;
  };
  onNavigate: (page: AppPage) => void;
  isAuthenticated: boolean;
}

const FEATURED_TRACKS = [
  {
    title: 'Zero-to-Network Analyst',
    stages: 'Stages 01 – 03',
    summary: 'Binary foundations, OSI/TCP/IP internals, Wireshark packet capture, and Linux shell mastery.',
    accent: 'from-[#00F5A0]/20 to-[#00CFFF]/10',
    target: 'roadmap' as AppPage,
  },
  {
    title: 'Web App & Offensive Labs',
    stages: 'Stages 04 – 06',
    summary: 'Python security automation, SQLi, XSS, SSRF, IDOR, Burp Suite methodology, and enumeration.',
    accent: 'from-[#00CFFF]/20 to-[#7867FF]/10',
    target: 'labs' as AppPage,
  },
  {
    title: 'DFIR, Malware & Cloud Mastery',
    stages: 'Stages 07 – 10',
    summary: 'Modern cryptography, incident response, reverse engineering, Kubernetes hardening, and red/blue ops.',
    accent: 'from-[#7867FF]/20 to-[#00F5A0]/10',
    target: 'ctf' as AppPage,
  },
];

export function LandingPage({ stages, stats, onNavigate, isAuthenticated }: LandingPageProps) {
  return (
    <div className="bg-[#05080F] text-[#F5F8FF] overflow-hidden">
      {/* 1. Full-Screen Cinematic Hero */}
      <section className="relative cq-grid-backdrop border-b border-slate-800/70">
        {/* Atmospheric Radial Lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/4 w-[540px] h-[540px] rounded-full bg-[#00F5A0]/10 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-20 right-1/6 w-[460px] h-[460px] rounded-full bg-[#00CFFF]/10 blur-[130px]"
        />

        <div className="relative max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center min-h-[calc(100vh-11rem)]">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-3">
                <CyberQuestLogo size="sm" />
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#00E676]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>CyberQuest · Zero Knowledge to Mastery</span>
                </div>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold tracking-tight text-[#F5F8FF] leading-[1.06] text-balance">
                Master the Art of{' '}
                <span className="bg-gradient-to-r from-[#00F5A0] via-[#00CFFF] to-[#7867FF] bg-clip-text text-transparent">
                  Cybersecurity.
                </span>
              </h1>

              <p className="text-lg sm:text-xl text-[#F5F8FF]/90 font-medium">
                Learn. Practise. Challenge Yourself. Become a Cybersecurity Expert.
              </p>

              <p className="text-sm sm:text-base text-[#9AA9BE] leading-relaxed max-w-xl">
                Train across 10 structured stages—from binary foundations and packet analysis to OWASP Top 10
                exploitation, digital forensics, interactive CTF arenas, timed certification exams, and
                hint-first Gemini AI tutoring.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer shadow-[0_10px_30px_-8px_rgba(0,245,160,0.55)]"
                >
                  <span>{isAuthenticated ? 'Continue Training' : 'Start Learning'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl text-sm font-semibold text-[#F5F8FF] bg-[#0D1728] border border-slate-700/80 hover:border-[#00CFFF]/60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#00CFFF]" />
                  <span>Explore Learning Paths</span>
                </button>
              </div>
            </motion.div>

            {/* Interactive 3D Shield & Holographic Globe */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 flex flex-col"
            >
              <div className="relative rounded-2xl border border-slate-800/90 bg-[#070D19] overflow-hidden shadow-[0_30px_70px_-30px_rgba(0,207,255,0.28)]">
                <CyberHero3D />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-[#9AA9BE] px-1">
                <span>Interactive 3D Defense Shield & Telemetry Mesh</span>
                <span className="font-mono text-[#00E676]">Drag to rotate · Move or Shift+Drag to shift</span>
              </div>
            </motion.div>
          </div>

          {/* 2. Animated Statistics Proof Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Structured Mastery Stages', value: stats.totalStages || 10, suffix: '' },
              { label: '20-Part Deep-Dive Modules', value: stats.totalLessons, suffix: '+' },
              { label: 'Interactive Puzzles & CTFs', value: stats.totalPuzzles, suffix: '' },
              { label: 'Timed Certification Exams', value: stats.totalExams, suffix: '' },
            ].map((item) => (
              <div key={item.label} className="cq-surface rounded-2xl p-5">
                <p className="text-3xl font-display font-bold text-[#F5F8FF]">
                  <AnimatedCounter value={item.value} suffix={item.suffix} />
                </p>
                <p className="text-xs sm:text-sm text-[#9AA9BE] mt-1">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Popular Learning Paths & Training Pillars */}
      <section className="max-w-7xl mx-auto px-6 py-16 border-b border-slate-800/70">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#00CFFF]">
              Training Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-2 text-balance">
              Built like an elite cybersecurity range and structured university.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="text-sm font-medium text-[#00F5A0] hover:text-[#00CFFF] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Browse Knowledge Library</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {FEATURED_TRACKS.map((track) => (
            <button
              key={track.title}
              type="button"
              onClick={() => onNavigate(track.target)}
              className={`text-left p-6 rounded-2xl bg-gradient-to-br ${track.accent} border border-slate-800/90 cq-card-hover cursor-pointer`}
            >
              <span className="text-xs font-mono text-[#00F5A0]">{track.stages}</span>
              <h3 className="text-lg font-display font-bold text-[#F5F8FF] mt-2">{track.title}</h3>
              <p className="text-sm text-[#9AA9BE] mt-2 leading-relaxed">{track.summary}</p>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
                <span>Open Track</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#00CFFF]" />
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="text-left p-6 rounded-2xl cq-surface cq-card-hover cursor-pointer"
          >
            <BookOpen className="w-6 h-6 text-[#00F5A0] mb-4" />
            <h3 className="text-base font-display font-semibold text-[#F5F8FF]">20-Part Topic Library</h3>
            <p className="text-sm text-[#9AA9BE] mt-2 leading-relaxed">
              Architecture internals, interactive diagrams, 5-tier labs, mistakes, and interview Q&A.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('labs')}
            className="text-left p-6 rounded-2xl cq-surface cq-card-hover cursor-pointer"
          >
            <Terminal className="w-6 h-6 text-[#00CFFF] mb-4" />
            <h3 className="text-base font-display font-semibold text-[#F5F8FF]">Practical Cyber Labs</h3>
            <p className="text-sm text-[#9AA9BE] mt-2 leading-relaxed">
              Multi-panel IDE workspace with simulated Linux terminal, packet triage, SQLi, and forensics.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ai-tutor')}
            className="text-left p-6 rounded-2xl cq-surface cq-card-hover cursor-pointer"
          >
            <div className="mb-4">
              <CyberRobotAvatar size={42} />
            </div>
            <h3 className="text-base font-display font-semibold text-[#F5F8FF]">Hint-First AI Tutor</h3>
            <p className="text-sm text-[#9AA9BE] mt-2 leading-relaxed">
              Contextual Gemini guidance that diagnoses reasoning and guides CTF solves responsibly.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('exams')}
            className="text-left p-6 rounded-2xl cq-surface cq-card-hover cursor-pointer"
          >
            <Trophy className="w-6 h-6 text-[#7867FF] mb-4" />
            <h3 className="text-base font-display font-semibold text-[#F5F8FF]">Verified Certificates</h3>
            <p className="text-sm text-[#9AA9BE] mt-2 leading-relaxed">
              Earn badges, climb the global leaderboard, and unlock stage progression via timed exams.
            </p>
          </button>
        </div>
      </section>

      {/* 4. 10-Stage Curriculum Preview + Featured Challenges */}
      <section className="max-w-7xl mx-auto px-6 py-16 border-b border-slate-800/70">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#00F5A0]">
                Curriculum Roadmap
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-2 text-balance">
                Stages 01 to 10: Complete Zero-to-Master Progression
              </h2>
              <p className="text-sm text-[#9AA9BE] mt-3 leading-relaxed">
                Start with CPU registers and binary arithmetic, advance through TCP/IP, Linux, Python,
                OWASP web defense, cryptography, DFIR, and malware analysis, and master enterprise cloud security.
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-800 bg-[#0A1220]">
              <img
                src="/src/assets/images/diagram_network_topology_1797351894447.jpg"
                alt="Enterprise layered defense and network segmentation diagram"
                referrerPolicy="no-referrer"
                className="w-full h-52 object-cover"
              />
            </div>

            <div className="cq-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#00CFFF]">FEATURED CHALLENGES</span>
                <Flag className="w-4 h-4 text-[#00F5A0]" />
              </div>
              <p className="text-sm text-[#F5F8FF] font-medium">
                Solve server-verified packet analysis, SQLi defense, and CTF flags across 6 difficulty tiers.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('puzzles')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/35 hover:bg-[#00F5A0]/25 transition-colors cursor-pointer"
                >
                  Open Puzzle Arena
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ctf')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00CFFF]/15 text-[#00CFFF] border border-[#00CFFF]/35 hover:bg-[#00CFFF]/25 transition-colors cursor-pointer"
                >
                  Enter CTF Arena
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {stages.map((stage) => (
              <button
                key={stage.id}
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="text-left p-4 rounded-2xl cq-surface cq-card-hover cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#05080F] border border-slate-800 flex items-center justify-center text-[#00F5A0]">
                      <StageIcon order={stage.order} className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-mono text-[#00F5A0]">
                      Stage {String(stage.order).padStart(2, '0')}
                    </span>
                  </div>
                  <span className="text-xs text-[#9AA9BE] font-mono tabular-nums">
                    {stage.topics.length} topics
                  </span>
                </div>
                <h3 className="text-sm font-display font-semibold text-[#F5F8FF] mt-3">{stage.title}</h3>
                <p className="text-xs text-[#9AA9BE] mt-1 line-clamp-2">{stage.subtitle}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Achievements, Community & Defensive Philosophy */}
      <section className="max-w-7xl mx-auto px-6 py-16 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 cq-surface rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-center">
            <img
              src="/src/assets/images/badge_mastery_shield_1797351893703.jpg"
              alt="CyberQuest Mastery Shield Credential"
              referrerPolicy="no-referrer"
              className="w-36 h-36 rounded-2xl object-cover border border-[#7867FF]/40 shrink-0"
            />
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#7867FF]">
                <Award className="w-4 h-4" />
                <span>ACHIEVEMENTS & CERTIFICATES</span>
              </div>
              <h3 className="text-xl font-display font-bold text-[#F5F8FF]">
                Verifiable Credentials Built on Proven Mastery
              </h3>
              <p className="text-sm text-[#9AA9BE] leading-relaxed">
                Unlock Initiate, Operator, Specialist, and Master badges while earning printable CyberQuest
                certification records backed by timed server-graded exams.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('achievements')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00F5A0] hover:underline cursor-pointer"
              >
                <span>Preview Badges & Certificates</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 cq-surface rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#00CFFF]">
                <Users className="w-4 h-4" />
                <span>GLOBAL SECURITY COMMUNITY</span>
              </div>
              <h3 className="text-xl font-display font-bold text-[#F5F8FF]">
                Compete & Grow Responsibly
              </h3>
              <p className="text-sm text-[#9AA9BE] leading-relaxed">
                Track weekly and all-time rankings on the live leaderboard, save structured study notes,
                and sharpen defensive instincts inside isolated ethical labs.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('leaderboard')}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#05080F] border border-slate-700 text-[#F5F8FF] hover:border-[#00CFFF]/60 transition-colors cursor-pointer"
              >
                View Leaderboard
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all cursor-pointer"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Join CyberQuest'}
              </button>
            </div>
          </div>
        </div>

        {/* Ethical Lab Authorization Banner */}
        <div className="p-6 rounded-2xl bg-[#0A1220] border border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#00F5A0] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-display font-semibold text-[#F5F8FF]">
                Strict Defensive & Authorized Simulation Philosophy
              </h3>
              <p className="text-xs text-[#9AA9BE] mt-1">
                Every practical lab and CTF challenge inside CyberQuest executes inside isolated educational targets
                designed to strengthen defensive engineering and ethical security mastery.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#00CFFF] shrink-0">
            <Lock className="w-3.5 h-3.5" />
            <span>Authorized Range</span>
          </div>
        </div>
      </section>
    </div>
  );
}
