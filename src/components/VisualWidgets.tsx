import React, { useEffect, useState } from 'react';
import {
  Bug,
  Cloud,
  Code2,
  Cpu,
  FileSearch,
  Globe,
  Lock,
  Network,
  Shield,
  Terminal,
} from 'lucide-react';
import { motion } from 'motion/react';

export const CYBERQUEST_LOGO_URL =
  '/assets/aistudio/Gemini_Generated_Image_a4puua4puua4puua_095f73d3.png';

export function CyberQuestLogo({
  size = 'md',
  showWordmark = false,
  subtitle,
  className = '',
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}) {
  const sizeClasses = {
    xs: 'w-7 h-7 rounded-lg',
    sm: 'w-9 h-9 rounded-xl',
    md: 'w-11 h-11 rounded-xl',
    lg: 'w-14 h-14 rounded-2xl',
    xl: 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl',
  }[size];

  const textSize = {
    xs: 'text-sm',
    sm: 'text-base',
    md: 'text-lg sm:text-xl',
    lg: 'text-xl sm:text-2xl',
    xl: 'text-2xl sm:text-3xl',
  }[size];

  return (
    <span className={`inline-flex items-center gap-3 min-w-0 group ${className}`}>
      <span
        className={`${sizeClasses} shrink-0 overflow-hidden bg-[#05080D] border border-[#00E676]/30 shadow-[0_0_20px_-6px_rgba(0,230,118,0.45)] group-hover:border-[#00D9FF]/60 group-hover:shadow-[0_0_24px_-4px_rgba(0,217,255,0.55)] transition-all duration-200 inline-flex items-center justify-center`}
      >
        <img
          src={CYBERQUEST_LOGO_URL}
          alt="CyberQuest Official Logo"
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
          draggable={false}
        />
      </span>
      {showWordmark && (
        <span className="flex flex-col min-w-0 text-left">
          <span
            className={`${textSize} font-display font-bold tracking-tight text-[#F5F8FF] leading-none truncate`}
          >
            CYBER<span className="text-[#00E676]">QUEST</span>
          </span>
          {subtitle && (
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9AA9BE] mt-1 truncate">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/* 1. Animated Circular Progress Indicator */
export function CircularProgressRing({
  percent,
  size = 112,
  strokeWidth = 9,
  label,
  sublabel,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  sublabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="cqRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F5A0" />
            <stop offset="100%" stopColor="#00CFFF" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(154, 169, 190, 0.14)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#cqRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-display font-bold text-[#F5F8FF] tabular-nums leading-none">
          {label}
        </span>
        {sublabel && <span className="text-[11px] text-[#9AA9BE] mt-1">{sublabel}</span>}
      </div>
    </div>
  );
}

/* 2. Interactive SVG Topic / Stage Mastery Chart */
export interface MasteryBarPoint {
  label: string;
  shortLabel: string;
  completed: number;
  total: number;
  pct: number;
}

export function TopicMasteryChart({ data }: { data: MasteryBarPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-10 gap-2 items-end h-44 pt-4 px-1">
        {data.map((item, idx) => {
          const isHovered = hoveredIdx === idx;
          const barHeight = Math.max(8, item.pct);
          return (
            <div
              key={item.shortLabel}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
            >
              {isHovered && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 px-2.5 py-1.5 rounded-lg bg-[#05080F] border border-[#00F5A0]/40 text-[11px] whitespace-nowrap shadow-xl">
                  <p className="font-semibold text-[#F5F8FF]">{item.label}</p>
                  <p className="text-[#00F5A0] font-mono tabular-nums">
                    {item.completed}/{item.total} ({item.pct}%)
                  </p>
                </div>
              )}
              <div className="w-full max-w-[30px] h-full rounded-lg bg-[#05080F]/80 border border-slate-800/80 flex items-end overflow-hidden p-0.5">
                <motion.div
                  initial={{ height: '0%' }}
                  animate={{ height: `${barHeight}%` }}
                  transition={{ duration: 0.65, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full rounded-md transition-colors ${
                    item.pct > 0
                      ? 'bg-gradient-to-t from-[#00F5A0] to-[#00CFFF]'
                      : 'bg-slate-800/70'
                  } ${isHovered ? 'brightness-125' : ''}`}
                />
              </div>
              <span className="text-[11px] font-mono text-[#9AA9BE] group-hover:text-[#F5F8FF] tabular-nums">
                {item.shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* 3. Custom Futuristic Cybersecurity AI Robot Mascot Avatar */
export function CyberRobotAvatar({ size = 56 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative shrink-0 rounded-2xl bg-gradient-to-br from-[#0D1728] to-[#05080F] border border-[#00F5A0]/35 flex items-center justify-center shadow-[0_0_24px_-6px_rgba(0,245,160,0.35)]"
    >
      <svg viewBox="0 0 64 64" className="w-[78%] h-[78%]" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="cqBotVisor" x1="12" y1="22" x2="52" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00F5A0" />
            <stop offset="1" stopColor="#00CFFF" />
          </linearGradient>
        </defs>
        {/* Antenna */}
        <path d="M32 7v8" stroke="#00CFFF" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="32" cy="6" r="2.6" fill="#00F5A0" />
        {/* Head Shell */}
        <rect x="11" y="15" width="42" height="34" rx="11" fill="#0A1220" stroke="url(#cqBotVisor)" strokeWidth="2.2" />
        {/* Side Ears */}
        <rect x="6" y="25" width="5" height="14" rx="2.5" fill="#182742" stroke="#00CFFF" strokeWidth="1.4" />
        <rect x="53" y="25" width="5" height="14" rx="2.5" fill="#182742" stroke="#00CFFF" strokeWidth="1.4" />
        {/* Visor */}
        <rect x="17" y="23" width="30" height="15" rx="6" fill="#05080F" stroke="rgba(154,169,190,0.25)" strokeWidth="1.2" />
        {/* Eyes */}
        <circle cx="25.5" cy="30.5" r="3" fill="#00F5A0" />
        <circle cx="38.5" cy="30.5" r="3" fill="#00CFFF" />
        {/* Shield Chin Accent */}
        <path d="M25 43h14" stroke="#7867FF" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/* 4. Centered Creator Credit Footer */
export function CreatorFooter({
  onNavigate,
}: {
  onNavigate?: (page: 'roadmap' | 'library' | 'labs' | 'exams' | 'ctf') => void;
}) {
  return (
    <footer className="border-t border-slate-800/70 bg-[#05080F] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#9AA9BE]">
          <div className="flex items-center gap-3">
            <CyberQuestLogo size="sm" showWordmark />
            <span aria-hidden="true" className="text-slate-700">|</span>
            <span>From Zero Knowledge to Cybersecurity Mastery</span>
          </div>

          {onNavigate && (
            <div className="flex flex-wrap items-center justify-center gap-6">
              <button type="button" onClick={() => onNavigate('roadmap')} className="hover:text-[#00F5A0] transition-colors cursor-pointer">
                Curriculum
              </button>
              <button type="button" onClick={() => onNavigate('library')} className="hover:text-[#00F5A0] transition-colors cursor-pointer">
                Library
              </button>
              <button type="button" onClick={() => onNavigate('labs')} className="hover:text-[#00F5A0] transition-colors cursor-pointer">
                Authorized Labs
              </button>
              <button type="button" onClick={() => onNavigate('ctf')} className="hover:text-[#00F5A0] transition-colors cursor-pointer">
                CTF Arena
              </button>
              <button type="button" onClick={() => onNavigate('exams')} className="hover:text-[#00F5A0] transition-colors cursor-pointer">
                Certifications
              </button>
            </div>
          )}
        </div>

        {/* Glowing subtle divider */}
        <div className="h-px w-full bg-gradient-to-r from-transparent via-[#00F5A0]/45 to-transparent" />

        {/* Centered Creator Branding */}
        <div className="flex items-center justify-center pt-1">
          <div className="inline-flex items-center gap-2.5 text-sm font-display tracking-wide">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#00F5A0]" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M12 2.5L20 6v6c0 5.3-3.4 9.1-8 10.5C7.4 21.1 4 17.3 4 12V6l8-3.5z" />
              <path d="M8.5 11.5l1.7-2.5L12 11l1.8-2 1.7 2.5" stroke="#00CFFF" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[#9AA9BE]">Created by</span>
            <span className="font-semibold bg-gradient-to-r from-[#00F5A0] via-[#00CFFF] to-[#00F5A0] bg-clip-text text-transparent">
              Sahil Mirza
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* 5. Lightweight Animated Number Counter */
export function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || value <= 0) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const duration = 700;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

/* 6. Lightweight Terminal & Code Syntax Highlighter */
const TOKEN_REGEX =
  /(#.*$|\/\/.*$|"[^"\n]*"|'[^'\n]*'|\b(?:SELECT|FROM|WHERE|UNION|INSERT|UPDATE|DELETE|AND|OR|def|class|import|from|return|if|else|for|while|try|except|const|let|async|await|function|sudo|chmod|chown|nmap|tcpdump|grep|cat|ls|curl|python3|ssh)\b|\b\d+(?:\.\d+){0,3}\b|CQ\{[^}]+\})/gm;

export function CodeHighlighter({ code }: { code: string }) {
  const lines = code.split('\n');
  return (
    <pre className="p-4 rounded-xl bg-[#05080F] border border-slate-800/90 text-xs font-mono leading-relaxed overflow-x-auto text-slate-200">
      <code>
        {lines.map((line, lineIdx) => {
          const parts: React.ReactNode[] = [];
          let lastIndex = 0;
          let match: RegExpExecArray | null;
          TOKEN_REGEX.lastIndex = 0;
          while ((match = TOKEN_REGEX.exec(line)) !== null) {
            if (match.index > lastIndex) {
              parts.push(line.slice(lastIndex, match.index));
            }
            const token = match[0];
            let cls = 'text-slate-200';
            if (token.startsWith('#') || token.startsWith('//')) {
              cls = 'text-slate-500 italic';
            } else if (token.startsWith('CQ{')) {
              cls = 'text-[#00F5A0] font-semibold';
            } else if (token.startsWith('"') || token.startsWith("'")) {
              cls = 'text-amber-300';
            } else if (/^\d/.test(token)) {
              cls = 'text-[#7867FF]';
            } else {
              cls = 'text-[#00CFFF] font-medium';
            }
            parts.push(
              <span key={`${lineIdx}-${match.index}`} className={cls}>
                {token}
              </span>,
            );
            lastIndex = TOKEN_REGEX.lastIndex;
          }
          if (lastIndex < line.length) {
            parts.push(line.slice(lastIndex));
          }
          return (
            <div key={lineIdx} className="min-h-[1.25rem]">
              {parts.length > 0 ? parts : ' '}
            </div>
          );
        })}
      </code>
    </pre>
  );
}

/* 7. Stage Icon Mapping */
export function StageIcon({ order, className = 'w-5 h-5' }: { order: number; className?: string }) {
  switch (order) {
    case 1:
      return <Cpu className={className} />;
    case 2:
      return <Network className={className} />;
    case 3:
      return <Terminal className={className} />;
    case 4:
      return <Code2 className={className} />;
    case 5:
      return <Globe className={className} />;
    case 6:
      return <Shield className={className} />;
    case 7:
      return <Lock className={className} />;
    case 8:
      return <FileSearch className={className} />;
    case 9:
      return <Bug className={className} />;
    default:
      return <Cloud className={className} />;
  }
}
