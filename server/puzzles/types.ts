import type { ChallengeType, DifficultyLevel, PuzzleCategory, TerminalSimConfig } from '../../src/types/cyberquest.ts';

export interface ServerPuzzleDefinition {
  id: string;
  code: string;
  topic: string;
  subtopic: string;
  stageOrder: number;
  difficulty: DifficultyLevel;
  category: PuzzleCategory;
  challengeType: ChallengeType;
  title: string;
  description: string;
  learningObjective: string;
  estimatedMinutes: number;
  artifact?: string;
  terminalSim?: TerminalSimConfig;
  options?: string[];
  inputPlaceholder?: string;
  hints: [string, string, string];
  acceptedAnswers: string[];
  solutionExplanation: string;
  stepByStepSolution: string[];
  xpReward: number;
  isCtf: boolean;
  isDaily?: boolean;
  isWeekly?: boolean;
  isTimed?: boolean;
  relatedIds: string[];
  relatedLessonId: string;
  nextPuzzleId?: string;
  isPublished: boolean;
}

export const DIFFICULTY_XP: Record<'Beginner' | 'Intermediate' | 'Advanced' | 'Master', number> = {
  Beginner: 50,
  Intermediate: 100,
  Advanced: 150,
  Master: 250,
};

export const TIER_UNLOCK_XP: Record<string, number> = {
  Beginner: 0,
  Easy: 0,
  Intermediate: 300,
  Advanced: 1000,
  Expert: 1500,
  Master: 2200,
};

export interface CategoryMeta {
  category: PuzzleCategory;
  stageOrder: number;
  description: string;
  relatedLessonId: string;
}

export const CANONICAL_CATEGORIES: CategoryMeta[] = [
  {
    category: 'Computer Fundamentals',
    stageOrder: 1,
    description: 'CPU registers, memory layout, binary/hex math, filesystems, and core OS concepts.',
    relatedLessonId: 'les-1-arch',
  },
  {
    category: 'Networking',
    stageOrder: 2,
    description: 'OSI/TCP-IP traffic, DNS/DHCP telemetry, subnetting, firewalls, and packet inspection.',
    relatedLessonId: 'les-2-net',
  },
  {
    category: 'Linux and Windows',
    stageOrder: 3,
    description: 'POSIX permissions, shell simulations, PowerShell auditing, and privilege boundaries.',
    relatedLessonId: 'les-3-os',
  },
  {
    category: 'Python and Scripting',
    stageOrder: 4,
    description: 'Code security review, regex parsing, unsafe deserialization, and defensive automation.',
    relatedLessonId: 'les-4-code',
  },
  {
    category: 'Web Application Security',
    stageOrder: 5,
    description: 'SQLi, XSS, CSRF, SSRF, IDOR, session hardening, and modern API vulnerabilities.',
    relatedLessonId: 'les-5-web',
  },
  {
    category: 'Ethical Hacking',
    stageOrder: 6,
    description: 'Reconnaissance, Nmap service enumeration, lab privilege paths, and scope governance.',
    relatedLessonId: 'les-6-pentest',
  },
  {
    category: 'Cryptography',
    stageOrder: 7,
    description: 'Symmetric/asymmetric primitives, XOR, hashes, TLS 1.3, PKI, and nonce hygiene.',
    relatedLessonId: 'les-7-crypto',
  },
  {
    category: 'Digital Forensics',
    stageOrder: 8,
    description: 'Magic bytes, auth/SIEM logs, memory forensics, timelines, and evidence integrity.',
    relatedLessonId: 'les-8-dfir',
  },
  {
    category: 'Malware Analysis',
    stageOrder: 9,
    description: 'PE/ELF headers, API import tables, entropy packing, deobfuscation, and YARA rules.',
    relatedLessonId: 'les-9-malware',
  },
  {
    category: 'Advanced Cybersecurity and CTF',
    stageOrder: 10,
    description: 'Cloud IAM escalation, Kubernetes hardening, Active Directory, and multi-stage CTFs.',
    relatedLessonId: 'les-10-master',
  },
];

export function canonicalizeCategory(rawCategory: string, id = ''): string {
  const map: Record<string, string> = {
    'Computer Fundamentals': 'Computer Fundamentals',
    Networking: 'Networking',
    'Linux and Windows': 'Linux and Windows',
    Linux: 'Linux and Windows',
    'Python and Scripting': 'Python and Scripting',
    Programming: 'Python and Scripting',
    'Web Application Security': 'Web Application Security',
    'Web security': 'Web Application Security',
    'Ethical Hacking': 'Ethical Hacking',
    'Ethical hacking': 'Ethical Hacking',
    Cryptography: 'Cryptography',
    'Digital Forensics': 'Digital Forensics',
    'Digital forensics': 'Digital Forensics',
    'Malware Analysis': 'Malware Analysis',
    'Malware analysis': 'Malware Analysis',
    'Reverse engineering': 'Malware Analysis',
    'Advanced Cybersecurity and CTF': 'Advanced Cybersecurity and CTF',
    'Cloud security': 'Advanced Cybersecurity and CTF',
    'CTF challenges': 'Advanced Cybersecurity and CTF',
  };
  if (id === 'puz-ctf-01') return 'Web Application Security';
  if (id === 'puz-ctf-02') return 'Digital Forensics';
  if (id === 'puz-ctf-03') return 'Cryptography';
  if (id === 'puz-ctf-04') return 'Malware Analysis';
  return map[rawCategory] || rawCategory;
}
