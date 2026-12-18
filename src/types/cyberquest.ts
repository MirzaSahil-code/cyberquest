export type AppPage =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'roadmap'
  | 'library'
  | 'topic'
  | 'puzzles'
  | 'labs'
  | 'ctf'
  | 'ai-tutor'
  | 'exams'
  | 'leaderboard'
  | 'achievements'
  | 'profile'
  | 'admin-login'
  | 'admin';

export type UserRole = 'student' | 'admin';

export type DifficultyLevel =
  | 'Beginner'
  | 'Easy'
  | 'Intermediate'
  | 'Advanced'
  | 'Expert'
  | 'Master';

export type PuzzleCategory =
  | 'Computer Fundamentals'
  | 'Networking'
  | 'Linux and Windows'
  | 'Python and Scripting'
  | 'Web Application Security'
  | 'Ethical Hacking'
  | 'Cryptography'
  | 'Digital Forensics'
  | 'Malware Analysis'
  | 'Advanced Cybersecurity and CTF'
  // Legacy aliases retained for backward compatibility with prior seeded items
  | 'Linux'
  | 'Programming'
  | 'Web security'
  | 'Ethical hacking'
  | 'Digital forensics'
  | 'Malware analysis'
  | 'Cloud security'
  | 'Reverse engineering'
  | 'CTF challenges';

export type ChallengeType =
  | 'Multiple choice'
  | 'Fill in the blank'
  | 'Linux terminal simulation'
  | 'Networking and packet analysis'
  | 'Python code analysis'
  | 'Log file investigation'
  | 'Cryptography and decoding'
  | 'Find the vulnerability'
  | 'Digital forensic investigation'
  | 'CTF flag submission'
  | 'Security configuration'
  // Legacy aliases
  | 'Fill in the blanks'
  | 'Decode the message'
  | 'Analyse network traffic'
  | 'Identify suspicious logs'
  | 'Terminal command exercises'
  | 'Code analysis'
  | 'Capture the Flag';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  handle: string;
  role: UserRole;
  xp: number;
  level: number;
  rankTitle: string;
  streak: number;
  learningMinutes: number;
  accuracyRate: number;
  totalAttempts: number;
  correctAttempts: number;
  completedLessonIds: string[];
  solvedPuzzleIds: string[];
  earnedBadges: string[];
  unlockedStageOrder: number;
  createdAt: string;
}

export interface StageDefinition {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  requiredXpToUnlock: number;
  requiredLessonsFromPrevStage: number;
  topics: string[];
  isPublished: boolean;
}

export interface CommandReference {
  command: string;
  purpose: string;
  example: string;
  explanation: string;
}

export interface TieredExercise {
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Master';
  title: string;
  prompt: string;
  hint: string;
  solution: string;
}

export interface InterviewQA {
  question: string;
  answer: string;
  difficulty: string;
}

export interface LessonTopic {
  id: string;
  stageId: string;
  stageOrder: number;
  slug: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  xpReward: number;
  difficulty: DifficultyLevel;
  // 20-part structured curriculum
  introduction: string;
  terminology: { term: string; definition: string }[];
  importance: string;
  howItWorksInternally: string;
  technicalExplanation: string;
  realWorldExamples: { title: string; scenario: string; impact: string }[];
  diagramSpec: {
    type: 'layers' | 'flow' | 'matrix' | 'memory' | 'crypto';
    caption: string;
    nodes: { label: string; detail: string; role?: string }[];
  };
  practicalDemonstrations: { title: string; codeOrOutput: string; walkthrough: string }[];
  commandsAndTools: CommandReference[];
  exercises: TieredExercise[]; // Beginner, Intermediate, Advanced, Expert, Master
  commonMistakes: { mistake: string; whyDangerous: string; fix: string }[];
  interviewQuestions: InterviewQA[];
  examId?: string;
  isPublished: boolean;
}

export interface TerminalSimConfig {
  hostname: string;
  cwd: string;
  commands: Record<string, string>;
}

export interface PuzzleChallenge {
  id: string;
  code: string;
  topic: string;
  subtopic: string;
  stageOrder: number;
  difficulty: DifficultyLevel;
  category: PuzzleCategory;
  canonicalCategory?: string;
  challengeType: ChallengeType;
  title: string;
  description: string;
  learningObjective: string;
  estimatedMinutes: number;
  artifact?: string; // Log snippet, code snippet, hex dump, packet frame, or cipher
  terminalSim?: TerminalSimConfig;
  options?: string[]; // For Multiple choice
  inputPlaceholder?: string;
  hints: string[]; // For authenticated learner: unlocked hints; for admin: all 3 hints
  totalHints?: number;
  hintsUsedByUser?: number;
  adjustedXpReward?: number;
  xpReward: number;
  isCtf: boolean;
  isDaily?: boolean;
  isWeekly?: boolean;
  isTimed?: boolean;
  relatedIds: string[];
  relatedLessonId?: string;
  nextPuzzleId?: string;
  isPublished: boolean;
  isUnlocked?: boolean;
  requiredXpToUnlock?: number;
  // Returned only after solved, explicitly revealed in non-exam practice, or for admin
  solutionExplanation?: string;
  stepByStepSolution?: string[];
  acceptedAnswers?: string[];
  solvedByUser?: boolean;
  solveCount?: number;
  attemptCount?: number;
  accuracyRate?: number;
}

export interface PuzzleAttemptRecord {
  id: string;
  puzzleId: string;
  puzzleCode: string;
  puzzleTitle: string;
  category: string;
  difficulty: string;
  isCorrect: boolean;
  hintsUsed: number;
  xpAwarded: number;
  elapsedSeconds: number;
  createdAt: string;
}

export interface PuzzleCategorySummary {
  category: string;
  stageOrder: number;
  description: string;
  totalPuzzles: number;
  solvedPuzzles: number;
  unlockedPuzzles: number;
  masteryPercent: number;
  difficultyBreakdown: {
    Beginner: number;
    Intermediate: number;
    Advanced: number;
    Master: number;
  };
  relatedLessonId: string;
}

export interface ExamQuestion {
  id: string;
  prompt: string;
  options: string[];
  difficulty: DifficultyLevel;
  topicTag: string;
  isPractical?: boolean;
}

export interface ExamDefinition {
  id: string;
  title: string;
  description: string;
  scopeType: 'topic' | 'stage' | 'master';
  stageOrder?: number;
  topicId?: string;
  timeLimitMinutes: number;
  passingScorePercent: number;
  xpReward: number;
  questionCount: number;
  questions: ExamQuestion[];
  isPublished: boolean;
}

export interface ExamResultRecord {
  id: string;
  examId: string;
  examTitle: string;
  userId: string;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  xpAwarded: number;
  durationSeconds: number;
  createdAt: string;
  feedback?: {
    questionId: string;
    prompt: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }[];
}

export interface StudyNote {
  id: string;
  userId: string;
  topicId?: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category: 'Curriculum' | 'Competition' | 'Platform';
  createdAt: string;
  isActive: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  handle: string;
  xp: number;
  weeklyXp: number;
  level: number;
  rankTitle: string;
  streak: number;
  solvedCount: number;
  accuracyRate: number;
}

export interface AiTutorConfig {
  model: string;
  thinkingLevel: 'low' | 'medium' | 'high';
  hintFirstMode: boolean;
  customSystemDirective: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  criteria: string;
  tier: 'Initiate' | 'Operator' | 'Specialist' | 'Master';
  xpBonus: number;
}
