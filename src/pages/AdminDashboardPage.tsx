import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CyberQuestLogo } from '../components/VisualWidgets';
import { apiRequest } from '../lib/api';
import type {
  AnnouncementItem,
  ExamDefinition,
  LessonTopic,
  PuzzleChallenge,
  StageDefinition,
  UserProfile,
} from '../types/cyberquest';

interface AdminDashboardPageProps {
  user: UserProfile | null;
  onDataChanged: () => void;
}

interface AdminOverviewResponse {
  analytics: {
    usersCount: number;
    solvesCount: number;
    lessonsCompleted: number;
    examsTaken: number;
    examPassRate: number;
    totalPuzzles?: number;
    publishedPuzzles?: number;
    puzzleAttemptAccuracy?: number;
  };
  users: {
    id: string;
    email: string;
    name: string;
    handle: string;
    role: 'student' | 'admin';
    isBlocked?: boolean;
    xp: number;
    streak: number;
    learningMinutes: number;
  }[];
  stages: StageDefinition[];
  lessons: LessonTopic[];
  puzzles: PuzzleChallenge[];
  exams: ExamDefinition[];
  announcements: AnnouncementItem[];
}

type AdminTab = 'analytics' | 'lessons' | 'puzzles' | 'exams' | 'users' | 'announcements' | 'admins';

const OWNER_ADMIN_ID = 'adm_34a04278-9ff';

const ADMIN_CATEGORIES = [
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
];

const ADMIN_DIFFICULTIES: { label: string; defaultXp: number }[] = [
  { label: 'Beginner', defaultXp: 50 },
  { label: 'Intermediate', defaultXp: 100 },
  { label: 'Advanced', defaultXp: 150 },
  { label: 'Master', defaultXp: 250 },
  { label: 'Easy', defaultXp: 50 },
  { label: 'Expert', defaultXp: 200 },
];

const ADMIN_FORMATS = [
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

export function AdminDashboardPage({ user, onDataChanged }: AdminDashboardPageProps) {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [restoringContent, setRestoringContent] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [xpEditingUser, setXpEditingUser] = useState<{ id: string; name: string; xp: number } | null>(null);
  const [xpInput, setXpInput] = useState('0');
  const [savingXp, setSavingXp] = useState(false);
  const isOwnerAdmin = user?.id === OWNER_ADMIN_ID;

  const [lStage, setLStage] = useState(1);
  const [lTitle, setLTitle] = useState('');
  const [lSummary, setLSummary] = useState('');
  const [lDifficulty, setLDifficulty] = useState('Intermediate');
  const [lXp, setLXp] = useState(140);
  const [lTech, setLTech] = useState('');

  // Create Puzzle State
  const [pTitle, setPTitle] = useState('');
  const [pStage, setPStage] = useState(1);
  const [pCategory, setPCategory] = useState('Computer Fundamentals');
  const [pDifficulty, setPDifficulty] = useState('Beginner');
  const [pType, setPType] = useState('Multiple choice');
  const [pXp, setPXp] = useState(50);
  const [pMinutes, setPMinutes] = useState(8);
  const [pObjective, setPObjective] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pArtifact, setPArtifact] = useState('');
  const [pAnswer, setPAnswer] = useState('');
  const [pHint1, setPHint1] = useState('');
  const [pHint2, setPHint2] = useState('');
  const [pHint3, setPHint3] = useState('');
  const [pExplain, setPExplain] = useState('');
  const [pStepsText, setPStepsText] = useState('');
  const [pRelatedLessonId, setPRelatedLessonId] = useState('les-1-arch');
  const [pIsCtf, setPIsCtf] = useState(false);
  const [pIsDaily, setPIsDaily] = useState(false);
  const [pIsWeekly, setPIsWeekly] = useState(false);
  const [pIsTimed, setPIsTimed] = useState(false);

  // Admin Puzzle Inventory Filters, Edit & JSON Import/Export
  const [pSearch, setPSearch] = useState('');
  const [pFilterCat, setPFilterCat] = useState('all');
  const [pFilterPub, setPFilterPub] = useState<'all' | 'published' | 'hidden'>('all');
  const [editingPuzzle, setEditingPuzzle] = useState<{
    id: string;
    code: string;
    title: string;
    category: string;
    difficulty: string;
    challengeType: string;
    stageOrder: number;
    estimatedMinutes: number;
    xpReward: number;
    learningObjective: string;
    description: string;
    artifact: string;
    hint1: string;
    hint2: string;
    hint3: string;
    acceptedAnswersText: string;
    solutionExplanation: string;
    stepsText: string;
    relatedLessonId: string;
    nextPuzzleId: string;
    isPublished: boolean;
    isCtf: boolean;
    isDaily: boolean;
    isWeekly: boolean;
    isTimed: boolean;
  } | null>(null);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');

  const [qExamId, setQExamId] = useState('exam-stage-1');
  const [qPrompt, setQPrompt] = useState('');
  const [qOpt0, setQOpt0] = useState('');
  const [qOpt1, setQOpt1] = useState('');
  const [qOpt2, setQOpt2] = useState('');
  const [qOpt3, setQOpt3] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qExplain, setQExplain] = useState('');

  const [aTitle, setATitle] = useState('');
  const [aBody, setABody] = useState('');
  const [aCat, setACat] = useState<'Curriculum' | 'Competition' | 'Platform'>('Platform');


  async function handleRestoreOriginalContent() {
    const confirmed = window.confirm(
      'Restore the original CyberQuest stages, lessons, puzzles, exams, badges and announcements into D1? Existing records and all user progress will be preserved.'
    );
    if (!confirmed) return;

    setRestoringContent(true);
    setMsg(null);
    try {
      const result = await apiRequest<{
        ok: boolean;
        message: string;
        inserted: Record<string, number>;
        totals: Record<string, number>;
      }>('/api/admin/seed-content', { method: 'POST' });

      const totals = Object.entries(result.totals || {})
        .map(([table, count]) => `${table}: ${count}`)
        .join(' · ');
      setMsg(`Content restoration completed. ${totals}`);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Content restoration failed.');
    } finally {
      setRestoringContent(false);
    }
  }

  async function loadAdminData() {
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
      setData(res);
      if (res.exams.length > 0) setQExamId(res.exams[0].id);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="p-8 rounded-2xl cq-surface text-center space-y-4">
        <div className="flex justify-center">
          <CyberQuestLogo size="lg" />
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-mono text-red-400">
          <ShieldAlert className="w-4 h-4" />
          <span>RESTRICTED OPERATIONS</span>
        </div>
        <h1 className="text-xl font-display font-bold text-[#F5F8FF]">Administrator Access Required</h1>
        <p className="text-xs text-[#9AA9BE]">Sign in with an administrator account to manage CyberQuest.</p>
      </div>
    );
  }

  async function handleCreateLesson(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    await apiRequest('/api/admin/lessons', {
      method: 'POST',
      body: JSON.stringify({
        stageOrder: lStage,
        title: lTitle,
        summary: lSummary,
        difficulty: lDifficulty,
        xpReward: lXp,
        technicalExplanation: lTech,
      }),
    });
    setLTitle('');
    setLSummary('');
    setLTech('');
    setMsg('New 20-part lesson module created and published.');
    await loadAdminData();
    onDataChanged();
  }

  async function handleDeleteLesson(id: string) {
    await apiRequest(`/api/admin/lessons/${id}`, { method: 'DELETE' });
    setMsg('Lesson removed.');
    await loadAdminData();
    onDataChanged();
  }

  const filteredPuzzles = useMemo(() => {
    if (!data) return [];
    const q = pSearch.trim().toLowerCase();
    return data.puzzles.filter((p) => {
      const cat = p.canonicalCategory || p.category;
      if (pFilterCat !== 'all' && cat !== pFilterCat && p.category !== pFilterCat) return false;
      if (pFilterPub === 'published' && !p.isPublished) return false;
      if (pFilterPub === 'hidden' && p.isPublished) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [data, pSearch, pFilterCat, pFilterPub]);

  async function handleCreatePuzzle(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const steps = pStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    await apiRequest('/api/admin/puzzles', {
      method: 'POST',
      body: JSON.stringify({
        title: pTitle,
        stageOrder: pStage,
        category: pCategory,
        difficulty: pDifficulty,
        challengeType: pType,
        xpReward: pXp,
        estimatedMinutes: pMinutes,
        learningObjective: pObjective || `Apply ${pCategory} analysis principles.`,
        description: pDesc,
        artifact: pArtifact,
        acceptedAnswers: pAnswer
          .split('\n')
          .map((a) => a.trim())
          .filter(Boolean),
        hint1: pHint1,
        hint2: pHint2,
        hint3: pHint3,
        solutionExplanation: pExplain,
        stepByStepSolution: steps.length > 0 ? steps : undefined,
        relatedLessonId: pRelatedLessonId,
        isCtf: pIsCtf,
        isDaily: pIsDaily,
        isWeekly: pIsWeekly,
        isTimed: pIsTimed,
      }),
    });
    setPTitle('');
    setPObjective('');
    setPDesc('');
    setPArtifact('');
    setPAnswer('');
    setPHint1('');
    setPHint2('');
    setPHint3('');
    setPExplain('');
    setPStepsText('');
    setPIsDaily(false);
    setPIsWeekly(false);
    setPIsTimed(false);
    setMsg('Challenge added to arena.');
    await loadAdminData();
    onDataChanged();
  }

  function startEditingPuzzle(p: PuzzleChallenge) {
    setEditingPuzzle({
      id: p.id,
      code: p.code,
      title: p.title,
      category: p.canonicalCategory || p.category,
      difficulty: p.difficulty,
      challengeType: p.challengeType,
      stageOrder: p.stageOrder,
      estimatedMinutes: p.estimatedMinutes || 10,
      xpReward: p.xpReward,
      learningObjective: p.learningObjective || '',
      description: p.description,
      artifact: p.artifact || '',
      hint1: p.hints?.[0] || '',
      hint2: p.hints?.[1] || '',
      hint3: p.hints?.[2] || '',
      acceptedAnswersText: (p.acceptedAnswers || []).join('\n'),
      solutionExplanation: p.solutionExplanation || '',
      stepsText: (p.stepByStepSolution || []).join('\n'),
      relatedLessonId: p.relatedLessonId || 'les-1-arch',
      nextPuzzleId: p.nextPuzzleId || '',
      isPublished: p.isPublished,
      isCtf: p.isCtf,
      isDaily: Boolean(p.isDaily),
      isWeekly: Boolean(p.isWeekly),
      isTimed: Boolean(p.isTimed),
    });
  }

  async function handleSaveEditedPuzzle(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPuzzle) return;
    setMsg(null);
    const answers = editingPuzzle.acceptedAnswersText
      .split('\n')
      .map((a) => a.trim())
      .filter(Boolean);
    const steps = editingPuzzle.stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    await apiRequest(`/api/admin/puzzles/${editingPuzzle.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: editingPuzzle.title,
        category: editingPuzzle.category,
        difficulty: editingPuzzle.difficulty,
        challengeType: editingPuzzle.challengeType,
        stageOrder: editingPuzzle.stageOrder,
        estimatedMinutes: editingPuzzle.estimatedMinutes,
        xpReward: editingPuzzle.xpReward,
        learningObjective: editingPuzzle.learningObjective,
        description: editingPuzzle.description,
        artifact: editingPuzzle.artifact,
        hints: [editingPuzzle.hint1, editingPuzzle.hint2, editingPuzzle.hint3],
        acceptedAnswers: answers.length > 0 ? answers : undefined,
        solutionExplanation: editingPuzzle.solutionExplanation,
        stepByStepSolution: steps,
        relatedLessonId: editingPuzzle.relatedLessonId,
        nextPuzzleId: editingPuzzle.nextPuzzleId,
        isPublished: editingPuzzle.isPublished,
        isCtf: editingPuzzle.isCtf,
        isDaily: editingPuzzle.isDaily,
        isWeekly: editingPuzzle.isWeekly,
        isTimed: editingPuzzle.isTimed,
      }),
    });
    setMsg(`Updated challenge ${editingPuzzle.code}.`);
    setEditingPuzzle(null);
    await loadAdminData();
    onDataChanged();
  }

  async function handleTogglePublishPuzzle(p: PuzzleChallenge) {
    await apiRequest(`/api/admin/puzzles/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isPublished: !p.isPublished }),
    });
    setMsg(`${p.code} is now ${!p.isPublished ? 'published' : 'hidden from students'}.`);
    await loadAdminData();
    onDataChanged();
  }

  async function handleExportPuzzlesJson() {
    setMsg(null);
    const exportRes = await apiRequest<{ exportedAt: string; count: number; puzzles: unknown[] }>(
      '/api/admin/puzzles/export',
    );
    const blob = new Blob([JSON.stringify(exportRes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `cyberquest-puzzles-${exportRes.exportedAt.slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setMsg(`Exported ${exportRes.count} puzzles to JSON.`);
  }

  async function handleImportPuzzlesJson(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const parsed = JSON.parse(importJsonText);
      const res = await apiRequest<{ imported: number; updated: number; skipped: number }>(
        '/api/admin/puzzles/import',
        {
          method: 'POST',
          body: JSON.stringify(parsed),
        },
      );
      setMsg(
        `JSON import completed: ${res.imported} imported, ${res.updated} updated, ${res.skipped} skipped.`,
      );
      setImportJsonText('');
      setShowImportPanel(false);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Invalid JSON payload for puzzle import.');
    }
  }

  async function handleDeletePuzzle(id: string) {
    await apiRequest(`/api/admin/puzzles/${id}`, { method: 'DELETE' });
    setMsg('Challenge removed.');
    await loadAdminData();
    onDataChanged();
  }

  async function handleAddExamQuestion(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest(`/api/admin/exams/${qExamId}/questions`, {
      method: 'POST',
      body: JSON.stringify({
        prompt: qPrompt,
        options: [qOpt0, qOpt1, qOpt2, qOpt3].filter(Boolean),
        correctIndex: qCorrectIdx,
        explanation: qExplain,
      }),
    });
    setQPrompt('');
    setQOpt0('');
    setQOpt1('');
    setQOpt2('');
    setQOpt3('');
    setQExplain('');
    setMsg('Question added to examination bank.');
    await loadAdminData();
    onDataChanged();
  }

  async function handleUpdateUser(uid: string, role: 'student' | 'admin', xp: number) {
    await apiRequest(`/api/admin/users/${uid}`, {
      method: 'PUT',
      body: JSON.stringify({ role, xp }),
    });
    setMsg('User record updated.');
    await loadAdminData();
  }

  async function handleUserAction(uid: string, action: string, payload: Record<string, unknown> = {}) {
    if (!isOwnerAdmin || uid === OWNER_ADMIN_ID) return;
    try {
      await apiRequest(`/api/admin/users/${uid}`, {
        method: 'PUT',
        body: JSON.stringify({ action, ...payload }),
      });
      setMsg('User account updated successfully.');
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to update user account.');
    }
  }

  async function handleEditUser(account: { id: string; name: string; email: string }) {
    const name = window.prompt('Update user name:', account.name);
    if (name === null) return;
    const email = window.prompt('Update user email:', account.email);
    if (email === null) return;
    await handleUserAction(account.id, 'edit', { name, email });
  }

  async function handleResetUserPassword(uid: string) {
    const password = window.prompt('Enter a new password (minimum 12 characters). Do not reuse your own password:');
    if (password === null) return;
    await handleUserAction(uid, 'password', { password });
  }

  function openXpEditor(account: { id: string; name: string; xp: number }) {
    setXpEditingUser(account);
    setXpInput(String(account.xp));
    setMsg(null);
  }

  async function saveUserXp(e: React.FormEvent) {
    e.preventDefault();
    if (!xpEditingUser || !/^\d+$/.test(xpInput.trim()) || Number(xpInput.trim()) > 10000000) {
      setMsg('XP must be a whole number from 0 to 10,000,000.');
      return;
    }
    setSavingXp(true);
    try {
      await handleUserAction(xpEditingUser.id, 'xp', { xp: Number(xpInput.trim()) });
      setXpEditingUser(null);
    } finally {
      setSavingXp(false);
    }
  }

  async function handleDeleteUser(account: { id: string; name: string }) {
    if (!isOwnerAdmin || account.id === OWNER_ADMIN_ID) return;
    if (!window.confirm(`Permanently delete ${account.name}'s account and all associated learning records? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/admin/users/${account.id}`, { method: 'DELETE' });
      setMsg(`Deleted ${account.name}'s account and associated records.`);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to delete user.');
    }
  }

  async function handleResetUserProgress(account: { id: string; name: string }) {
    if (!window.confirm(`Reset all XP, lesson completions, puzzle solves, lab completions and exam results for ${account.name}.`)) return;
    await handleUserAction(account.id, 'progress-reset');
  }



  async function handleRevokeAdmin(account: { id: string; name: string; xp: number }) {
    if (!isOwnerAdmin || account.id === OWNER_ADMIN_ID) return;
    if (!window.confirm(`Revoke administrator access from ${account.name}? Their account will become a student account.`)) return;
    try {
      await handleUpdateUser(account.id, 'student', account.xp);
      setMsg(`Administrator access revoked for ${account.name}.`);
      onDataChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to revoke administrator access.');
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwnerAdmin) return;
    setCreatingAdmin(true);
    setMsg(null);
    try {
      const result = await apiRequest<{
        ok: boolean;
        message: string;
        admin: { name: string; email: string };
      }>('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          name: newAdminName,
          email: newAdminEmail,
          password: newAdminPassword,
        }),
      });
      setMsg(`Administrator account created for ${result.admin.name} (${result.admin.email}). They can now use Admin Login.`);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      await loadAdminData();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to create administrator.');
    } finally {
      setCreatingAdmin(false);
    }
  }

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: aTitle, body: aBody, category: aCat }),
    });
    setATitle('');
    setABody('');
    setMsg('Announcement published to student dashboards.');
    await loadAdminData();
    onDataChanged();
  }

  async function handleDeleteAnnouncement(id: string) {
    await apiRequest(`/api/admin/announcements/${id}`, { method: 'DELETE' });
    await loadAdminData();
    onDataChanged();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <CyberQuestLogo size="md" />
        <div className="flex-1 min-w-[180px]">
          <p className="text-xs font-mono uppercase tracking-wider text-[#00E676]">
            SaaS Operations & Curriculum Control
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] mt-0.5">
            Admin Operations Console
          </h1>
        </div>
        <button
          type="button"
          onClick={handleRestoreOriginalContent}
          disabled={restoringContent}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {restoringContent ? 'Restoring Content...' : 'Restore Original Content'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl cq-surface">
        {[
          { id: 'analytics', label: 'Analytics & Stages' },
          { id: 'lessons', label: 'Lessons CRUD' },
          { id: 'puzzles', label: 'Puzzles & CTF' },
          { id: 'exams', label: 'Exam Bank' },
          { id: 'users', label: 'Users & Ranks' },
          ...(isOwnerAdmin ? [{ id: 'admins', label: 'Admin Access' }] : []),
          { id: 'announcements', label: 'Announcements' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as AdminTab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              tab === t.id
                ? 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F]'
                : 'text-[#9AA9BE] hover:bg-[#05080F] hover:text-[#F5F8FF]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/35 text-xs text-[#00F5A0]">
          {msg}
        </div>
      )}

      {loading || !data ? (
        <div className="p-6 rounded-2xl cq-surface text-sm text-[#9AA9BE]">
          Loading platform administration data...
        </div>
      ) : (
        <>
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Registered Users</p>
                  <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">
                    {data.analytics.usersCount}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Puzzle Solves</p>
                  <p className="text-2xl font-display font-bold text-[#00F5A0] tabular-nums mt-1">
                    {data.analytics.solvesCount}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Lesson Completions</p>
                  <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">
                    {data.analytics.lessonsCompleted}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Exams Submitted</p>
                  <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">
                    {data.analytics.examsTaken}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Exam Pass Rate</p>
                  <p className="text-2xl font-display font-bold text-[#00CFFF] tabular-nums mt-1">
                    {data.analytics.examPassRate}%
                  </p>
                </div>
              </div>

              {/* Clean Curriculum Distribution Summary */}
              <div className="p-6 rounded-2xl cq-surface space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                    Curriculum Content & Threshold Overview
                  </h2>
                  <BarChart3 className="w-4 h-4 text-[#00CFFF]" />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-[#9AA9BE] border-b border-slate-800">
                      <tr>
                        <th className="py-2 pr-4">Stage</th>
                        <th className="py-2 pr-4">Title</th>
                        <th className="py-2 pr-4">Required XP</th>
                        <th className="py-2">Topics</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {data.stages.map((s) => (
                        <tr key={s.id} className="text-slate-300">
                          <td className="py-2.5 pr-4 font-mono text-[#00F5A0]">{s.order}</td>
                          <td className="py-2.5 pr-4 font-medium text-[#F5F8FF]">{s.title}</td>
                          <td className="py-2.5 pr-4 font-mono tabular-nums">{s.requiredXpToUnlock} XP</td>
                          <td className="py-2.5 tabular-nums">{s.topics.length}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'lessons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateLesson} className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">Add Lesson Module</h2>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={lStage}
                    onChange={(e) => setLStage(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  >
                    {data.stages.map((s) => (
                      <option key={s.id} value={s.order}>
                        Stage {s.order}: {s.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={lDifficulty}
                    onChange={(e) => setLDifficulty(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  >
                    {['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert', 'Master'].map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={lTitle}
                  onChange={(e) => setLTitle(e.target.value)}
                  placeholder="Lesson title"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <textarea
                  rows={2}
                  required
                  value={lSummary}
                  onChange={(e) => setLSummary(e.target.value)}
                  placeholder="Concise summary"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <textarea
                  rows={3}
                  value={lTech}
                  onChange={(e) => setLTech(e.target.value)}
                  placeholder="Technical explanation"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <input
                  type="number"
                  value={lXp}
                  onChange={(e) => setLXp(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Publish Lesson</span>
                </button>
              </form>

              <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                  Published Lessons ({data.lessons.length})
                </h2>
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                  {data.lessons.map((l) => (
                    <div
                      key={l.id}
                      className="p-3.5 rounded-xl bg-[#05080F] border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F5F8FF] truncate">{l.title}</p>
                        <p className="text-xs text-[#9AA9BE]">
                          Stage {l.stageOrder} · {l.difficulty} · +{l.xpReward} XP
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteLesson(l.id)}
                        className="p-1.5 text-[#9AA9BE] hover:text-red-400 cursor-pointer"
                        aria-label="Delete lesson"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'puzzles' && (
            <div className="space-y-6">
              {/* Puzzle Analytics + JSON Import/Export Toolbar */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Total Puzzles</p>
                  <p className="text-2xl font-display font-bold text-[#F5F8FF] tabular-nums mt-1">
                    {data.analytics.totalPuzzles ?? data.puzzles.length}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Published</p>
                  <p className="text-2xl font-display font-bold text-[#00F5A0] tabular-nums mt-1">
                    {data.analytics.publishedPuzzles ?? data.puzzles.filter((p) => p.isPublished).length}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Total Solves</p>
                  <p className="text-2xl font-display font-bold text-[#00CFFF] tabular-nums mt-1">
                    {data.analytics.solvesCount}
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface">
                  <p className="text-xs text-[#9AA9BE]">Attempt Accuracy</p>
                  <p className="text-2xl font-display font-bold text-[#7867FF] tabular-nums mt-1">
                    {data.analytics.puzzleAttemptAccuracy ?? 100}%
                  </p>
                </div>
                <div className="p-4 rounded-2xl cq-surface flex flex-col justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportPuzzlesJson}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs font-semibold text-[#00CFFF] hover:border-[#00CFFF]/60 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportPanel((prev) => !prev)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs font-semibold text-[#00F5A0] hover:border-[#00F5A0]/60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import JSON</span>
                  </button>
                </div>
              </div>

              {showImportPanel && (
                <form onSubmit={handleImportPuzzlesJson} className="p-6 rounded-2xl cq-surface border border-[#00F5A0]/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                      Bulk Import / Upsert Puzzles (JSON)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowImportPanel(false)}
                      className="text-xs text-[#9AA9BE] hover:text-[#F5F8FF] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs text-[#9AA9BE]">
                    Upload an exported `.json` file or paste JSON matching `{`{ "puzzles": [...] }`}` (1 to 200 entries; each entry needs title, description, acceptedAnswers[], and 3 hints[]).
                  </p>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => setImportJsonText(String(reader.result || ''));
                      reader.readAsText(file);
                    }}
                    className="block text-xs text-[#9AA9BE]"
                  />
                  <textarea
                    rows={5}
                    required
                    value={importJsonText}
                    onChange={(e) => setImportJsonText(e.target.value)}
                    placeholder='{"puzzles": [{"title": "...", "category": "Networking", "difficulty": "Beginner", "description": "...", "hints": ["h1","h2","h3"], "acceptedAnswers": ["ans"]}]}'
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Run JSON Import</span>
                  </button>
                </form>
              )}

              {/* Inline Edit Modal / Drawer */}
              {editingPuzzle && (
                <form
                  onSubmit={handleSaveEditedPuzzle}
                  className="p-6 rounded-2xl cq-surface border border-[#00CFFF]/45 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                      Edit Challenge · <span className="font-mono text-[#00CFFF]">{editingPuzzle.code}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setEditingPuzzle(null)}
                      className="p-1.5 text-[#9AA9BE] hover:text-[#F5F8FF] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={editingPuzzle.title}
                      onChange={(e) => setEditingPuzzle({ ...editingPuzzle, title: e.target.value })}
                      placeholder="Title"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <select
                      value={editingPuzzle.category}
                      onChange={(e) => setEditingPuzzle({ ...editingPuzzle, category: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {ADMIN_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editingPuzzle.challengeType}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, challengeType: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {ADMIN_FORMATS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <select
                      value={editingPuzzle.difficulty}
                      onChange={(e) => {
                        const diff = e.target.value;
                        const found = ADMIN_DIFFICULTIES.find((d) => d.label === diff);
                        setEditingPuzzle({
                          ...editingPuzzle,
                          difficulty: diff,
                          xpReward: found ? found.defaultXp : editingPuzzle.xpReward,
                        });
                      }}
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {ADMIN_DIFFICULTIES.map((d) => (
                        <option key={d.label} value={d.label}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={25}
                      max={1000}
                      value={editingPuzzle.xpReward}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, xpReward: Number(e.target.value) })
                      }
                      placeholder="XP"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <input
                      type="number"
                      min={2}
                      max={120}
                      value={editingPuzzle.estimatedMinutes}
                      onChange={(e) =>
                        setEditingPuzzle({
                          ...editingPuzzle,
                          estimatedMinutes: Number(e.target.value),
                        })
                      }
                      placeholder="Est Min"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <select
                      value={editingPuzzle.relatedLessonId}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, relatedLessonId: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {data.lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          S{l.stageOrder}: {l.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editingPuzzle.nextPuzzleId}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, nextPuzzleId: e.target.value })
                      }
                      placeholder="Next Puzzle ID"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF]"
                    />
                  </div>

                  <input
                    type="text"
                    value={editingPuzzle.learningObjective}
                    onChange={(e) =>
                      setEditingPuzzle({ ...editingPuzzle, learningObjective: e.target.value })
                    }
                    placeholder="Learning Objective"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <textarea
                      rows={3}
                      required
                      value={editingPuzzle.description}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, description: e.target.value })
                      }
                      placeholder="Problem statement"
                      className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <textarea
                      rows={3}
                      value={editingPuzzle.artifact}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, artifact: e.target.value })
                      }
                      placeholder="Artifact (code/logs/hex/packet)"
                      className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF]"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={editingPuzzle.hint1}
                      onChange={(e) => setEditingPuzzle({ ...editingPuzzle, hint1: e.target.value })}
                      placeholder="Hint 1"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <input
                      type="text"
                      value={editingPuzzle.hint2}
                      onChange={(e) => setEditingPuzzle({ ...editingPuzzle, hint2: e.target.value })}
                      placeholder="Hint 2"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <input
                      type="text"
                      value={editingPuzzle.hint3}
                      onChange={(e) => setEditingPuzzle({ ...editingPuzzle, hint3: e.target.value })}
                      placeholder="Hint 3"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <textarea
                      rows={3}
                      value={editingPuzzle.acceptedAnswersText}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, acceptedAnswersText: e.target.value })
                      }
                      placeholder="Accepted answers (one per line)"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF]"
                    />
                    <textarea
                      rows={3}
                      value={editingPuzzle.solutionExplanation}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, solutionExplanation: e.target.value })
                      }
                      placeholder="Solution explanation"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <textarea
                      rows={3}
                      value={editingPuzzle.stepsText}
                      onChange={(e) =>
                        setEditingPuzzle({ ...editingPuzzle, stepsText: e.target.value })
                      }
                      placeholder="Step-by-step walkthrough (one step per line)"
                      className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#9AA9BE]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPuzzle.isPublished}
                        onChange={(e) =>
                          setEditingPuzzle({ ...editingPuzzle, isPublished: e.target.checked })
                        }
                        className="accent-[#00F5A0]"
                      />
                      <span>Published</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPuzzle.isCtf}
                        onChange={(e) =>
                          setEditingPuzzle({ ...editingPuzzle, isCtf: e.target.checked })
                        }
                        className="accent-[#00F5A0]"
                      />
                      <span>CTF Arena</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPuzzle.isDaily}
                        onChange={(e) =>
                          setEditingPuzzle({ ...editingPuzzle, isDaily: e.target.checked })
                        }
                        className="accent-[#00F5A0]"
                      />
                      <span>Daily Challenge</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPuzzle.isWeekly}
                        onChange={(e) =>
                          setEditingPuzzle({ ...editingPuzzle, isWeekly: e.target.checked })
                        }
                        className="accent-[#00F5A0]"
                      />
                      <span>Weekly Challenge</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPuzzle.isTimed}
                        onChange={(e) =>
                          setEditingPuzzle({ ...editingPuzzle, isTimed: e.target.checked })
                        }
                        className="accent-[#00F5A0]"
                      />
                      <span>Timed Challenge</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPuzzle(null)}
                      className="px-4 py-2.5 rounded-xl text-xs text-[#9AA9BE] bg-[#05080F] border border-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Create Puzzle Form */}
                <form onSubmit={handleCreatePuzzle} className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-3">
                  <h2 className="text-base font-display font-bold text-[#F5F8FF]">Create Puzzle / CTF</h2>
                  <input
                    type="text"
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="Challenge title"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={pCategory}
                      onChange={(e) => {
                        const idx = ADMIN_CATEGORIES.indexOf(e.target.value);
                        setPCategory(e.target.value);
                        if (idx >= 0) setPStage(idx + 1);
                      }}
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {ADMIN_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={pDifficulty}
                      onChange={(e) => {
                        const diff = e.target.value;
                        setPDifficulty(diff);
                        const found = ADMIN_DIFFICULTIES.find((d) => d.label === diff);
                        if (found) setPXp(found.defaultXp);
                      }}
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {ADMIN_DIFFICULTIES.map((d) => (
                        <option key={d.label} value={d.label}>
                          {d.label} ({d.defaultXp} XP)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={pType}
                      onChange={(e) => setPType(e.target.value)}
                      className="col-span-2 px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {ADMIN_FORMATS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={25}
                      max={1000}
                      value={pXp}
                      onChange={(e) => setPXp(Number(e.target.value))}
                      placeholder="XP"
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={pRelatedLessonId}
                      onChange={(e) => setPRelatedLessonId(e.target.value)}
                      className="col-span-2 px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      {data.lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          Lesson S{l.stageOrder}: {l.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={2}
                      max={120}
                      value={pMinutes}
                      onChange={(e) => setPMinutes(Number(e.target.value))}
                      placeholder="Min"
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                  </div>
                  <input
                    type="text"
                    value={pObjective}
                    onChange={(e) => setPObjective(e.target.value)}
                    placeholder="Learning objective"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  />
                  <textarea
                    rows={2}
                    required
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    placeholder="Problem statement"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  />
                  <textarea
                    rows={2}
                    value={pArtifact}
                    onChange={(e) => setPArtifact(e.target.value)}
                    placeholder="Optional log / hex / packet / code artifact"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF]"
                  />
                  <textarea
                    rows={2}
                    required
                    value={pAnswer}
                    onChange={(e) => setPAnswer(e.target.value)}
                    placeholder="Accepted answers (one per line)"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF]"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={pHint1}
                      onChange={(e) => setPHint1(e.target.value)}
                      placeholder="Hint 1"
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <input
                      type="text"
                      value={pHint2}
                      onChange={(e) => setPHint2(e.target.value)}
                      placeholder="Hint 2"
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                    <input
                      type="text"
                      value={pHint3}
                      onChange={(e) => setPHint3(e.target.value)}
                      placeholder="Hint 3"
                      className="px-2.5 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    />
                  </div>
                  <input
                    type="text"
                    value={pExplain}
                    onChange={(e) => setPExplain(e.target.value)}
                    placeholder="Solution explanation"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  />
                  <textarea
                    rows={2}
                    value={pStepsText}
                    onChange={(e) => setPStepsText(e.target.value)}
                    placeholder="Step-by-step solution (one step per line)"
                    className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                  />
                  <div className="flex flex-wrap gap-3 text-xs text-[#9AA9BE]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={pIsCtf} onChange={(e) => setPIsCtf(e.target.checked)} />
                      <span>CTF Arena</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={pIsDaily} onChange={(e) => setPIsDaily(e.target.checked)} />
                      <span>Daily</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={pIsWeekly} onChange={(e) => setPIsWeekly(e.target.checked)} />
                      <span>Weekly</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={pIsTimed} onChange={(e) => setPIsTimed(e.target.checked)} />
                      <span>Timed</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
                  >
                    Publish Challenge
                  </button>
                </form>

                {/* Filterable Puzzle Inventory */}
                <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                      Challenge Inventory ({filteredPuzzles.length} / {data.puzzles.length})
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#9AA9BE] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={pSearch}
                        onChange={(e) => setPSearch(e.target.value)}
                        placeholder="Search code or title..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                      />
                    </div>
                    <select
                      value={pFilterCat}
                      onChange={(e) => setPFilterCat(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      <option value="all">All Categories</option>
                      {ADMIN_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={pFilterPub}
                      onChange={(e) => setPFilterPub(e.target.value as 'all' | 'published' | 'hidden')}
                      className="px-2.5 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                    >
                      <option value="all">All Visibility</option>
                      <option value="published">Published</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>

                  <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
                    {filteredPuzzles.map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-xl bg-[#05080F] border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F5F8FF] truncate">
                            <span className="font-mono text-[#00CFFF] mr-2">{p.code}</span>
                            {p.title}
                          </p>
                          <p className="text-xs text-[#9AA9BE] tabular-nums">
                            {p.difficulty} · {p.canonicalCategory || p.category} · +{p.xpReward} XP ·{' '}
                            {p.solveCount ?? 0} solves · {p.attemptCount ?? 0} attempts (
                            {p.accuracyRate ?? 100}% acc)
                            {!p.isPublished && (
                              <span className="ml-2 text-amber-300 font-mono">[HIDDEN]</span>
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePublishPuzzle(p)}
                            className="p-1.5 text-[#9AA9BE] hover:text-[#00F5A0] cursor-pointer"
                            title={p.isPublished ? 'Unpublish puzzle' : 'Publish puzzle'}
                            aria-label="Toggle publish state"
                          >
                            {p.isPublished ? (
                              <Eye className="w-4 h-4 text-[#00F5A0]" />
                            ) : (
                              <EyeOff className="w-4 h-4 text-amber-300" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditingPuzzle(p)}
                            className="p-1.5 text-[#9AA9BE] hover:text-[#00CFFF] cursor-pointer"
                            title="Edit puzzle"
                            aria-label="Edit challenge"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePuzzle(p.id)}
                            className="p-1.5 text-[#9AA9BE] hover:text-red-400 cursor-pointer"
                            title="Delete puzzle"
                            aria-label="Delete challenge"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'exams' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAddExamQuestion} className="lg:col-span-6 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                  Add Question to Exam Bank
                </h2>
                <select
                  value={qExamId}
                  onChange={(e) => setQExamId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                >
                  {data.exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  required
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Question prompt"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" required value={qOpt0} onChange={(e) => setQOpt0(e.target.value)} placeholder="Option A (0)" className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]" />
                  <input type="text" required value={qOpt1} onChange={(e) => setQOpt1(e.target.value)} placeholder="Option B (1)" className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]" />
                  <input type="text" value={qOpt2} onChange={(e) => setQOpt2(e.target.value)} placeholder="Option C (2)" className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]" />
                  <input type="text" value={qOpt3} onChange={(e) => setQOpt3(e.target.value)} placeholder="Option D (3)" className="px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]" />
                </div>
                <select
                  value={qCorrectIdx}
                  onChange={(e) => setQCorrectIdx(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                >
                  <option value={0}>Correct Option: A (0)</option>
                  <option value={1}>Correct Option: B (1)</option>
                  <option value={2}>Correct Option: C (2)</option>
                  <option value={3}>Correct Option: D (3)</option>
                </select>
                <input
                  type="text"
                  required
                  value={qExplain}
                  onChange={(e) => setQExplain(e.target.value)}
                  placeholder="Answer explanation"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <button
                  type="submit"
                  className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
                >
                  Add Question
                </button>
              </form>

              <div className="lg:col-span-6 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">Examinations</h2>
                {data.exams.map((ex) => (
                  <div key={ex.id} className="p-4 rounded-xl bg-[#05080F] border border-slate-800">
                    <p className="text-sm font-medium text-[#F5F8FF]">{ex.title}</p>
                    <p className="text-xs text-[#9AA9BE] mt-1 tabular-nums">
                      {ex.questions.length} questions · Pass {ex.passingScorePercent}% · +{ex.xpReward} XP
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="p-6 rounded-2xl cq-surface space-y-4">
              <div>
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                  User Control Center ({data.users.length})
                </h2>
                <p className="text-xs text-[#9AA9BE] mt-1">All account controls below are available only to the Super Admin. The owner account is protected.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[900px]">
                  <thead className="text-[#9AA9BE] border-b border-slate-800">
                    <tr>
                      <th className="py-2 pr-4">Name / Email</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">XP</th>
                      <th className="py-2">Super Admin Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {data.users.map((u) => {
                      const protectedAccount = u.id === OWNER_ADMIN_ID;
                      return (
                        <tr key={u.id} className="text-slate-300 align-top">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-[#F5F8FF]">{u.name}</p>
                            <p className="text-[#9AA9BE] mt-1">{u.email}</p>
                          </td>
                          <td className="py-3 pr-4 font-mono">{protectedAccount ? 'SUPER ADMIN' : u.role}</td>
                          <td className="py-3 pr-4">
                            <span className={u.isBlocked ? 'text-red-300' : 'text-emerald-300'}>
                              {u.isBlocked ? 'Blocked' : 'Active'}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-mono tabular-nums">{u.xp}</td>
                          <td className="py-3">
                            {isOwnerAdmin && !protectedAccount ? (
                              <div className="flex flex-wrap gap-1.5 max-w-[560px]">
                                <button type="button" onClick={() => handleEditUser(u)} className="px-2.5 py-1 rounded-lg bg-[#05080F] border border-slate-700 hover:border-[#00CFFF]/50">Edit details</button>
                                <button type="button" onClick={() => handleResetUserPassword(u.id)} className="px-2.5 py-1 rounded-lg bg-[#05080F] border border-slate-700 hover:border-[#00CFFF]/50">Reset password</button>
                                <button type="button" onClick={() => openXpEditor(u)} className="px-2.5 py-1 rounded-lg bg-[#05080F] border border-slate-700 hover:border-[#00F5A0]/50">Set XP</button>
                                <button type="button" onClick={() => handleUserAction(u.id, u.isBlocked ? 'unblock' : 'block')} className="px-2.5 py-1 rounded-lg bg-[#05080F] border border-amber-500/40 text-amber-200">{u.isBlocked ? 'Unblock' : 'Block'}</button>
                                <button type="button" onClick={() => handleUserAction(u.id, 'role', { role: u.role === 'admin' ? 'student' : 'admin' })} className="px-2.5 py-1 rounded-lg bg-[#05080F] border border-slate-700">{u.role === 'admin' ? 'Demote to student' : 'Promote to admin'}</button>
                                <button type="button" onClick={() => handleResetUserProgress(u)} className="px-2.5 py-1 rounded-lg bg-[#05080F] border border-slate-700">Reset progress</button>
                                <button type="button" onClick={() => handleDeleteUser(u)} className="px-2.5 py-1 rounded-lg border border-red-500/40 text-red-300">Delete account</button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-[#00F5A0] font-mono">{protectedAccount ? 'OWNER PROTECTED' : 'SUPER ADMIN ONLY'}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}


          {tab === 'admins' && isOwnerAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateAdmin} className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#00F5A0]" />
                  <h2 className="text-base font-display font-bold text-[#F5F8FF]">Create Administrator</h2>
                </div>
                <p className="text-xs text-[#9AA9BE] leading-relaxed">
                  Super Admin control. You can create administrators and revoke their access at any time. Created administrators cannot manage other administrators.
                </p>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Administrator full name"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Administrator email"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <input
                  type="password"
                  required
                  minLength={12}
                  autoComplete="new-password"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Temporary password (12+ characters)"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <button
                  type="submit"
                  disabled={creatingAdmin}
                  className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] disabled:opacity-50 cursor-pointer"
                >
                  {creatingAdmin ? 'Creating Administrator...' : 'Create Admin Account'}
                </button>
              </form>

              <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">Current Administrators</h2>
                {data.users.filter((account) => account.role === 'admin').map((account) => (
                  <div key={account.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#05080F] border border-slate-800">
                    <div>
                      <p className="text-sm font-semibold text-[#F5F8FF]">{account.name}</p>
                      <p className="text-xs text-[#9AA9BE]">{account.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#00F5A0]">
                        {account.id === OWNER_ADMIN_ID ? 'SUPER ADMIN · OWNER' : 'ADMINISTRATOR'}
                      </span>
                      {account.id !== OWNER_ADMIN_ID && (
                        <button
                          type="button"
                          onClick={() => handleRevokeAdmin(account)}
                          className="px-2.5 py-1 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 text-[10px] font-semibold"
                        >
                          Revoke Access
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateAnnouncement} className="lg:col-span-5 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">Publish Announcement</h2>
                <select
                  value={aCat}
                  onChange={(e) => setACat(e.target.value as 'Curriculum' | 'Competition' | 'Platform')}
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                >
                  <option value="Platform">Platform</option>
                  <option value="Curriculum">Curriculum</option>
                  <option value="Competition">Competition</option>
                </select>
                <input
                  type="text"
                  required
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  placeholder="Announcement headline"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <textarea
                  rows={3}
                  required
                  value={aBody}
                  onChange={(e) => setABody(e.target.value)}
                  placeholder="Announcement details"
                  className="w-full px-3 py-2 rounded-xl bg-[#05080F] border border-slate-700 text-xs text-[#F5F8FF]"
                />
                <button
                  type="submit"
                  className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
                >
                  Publish
                </button>
              </form>

              <div className="lg:col-span-7 p-6 rounded-2xl cq-surface space-y-3">
                <h2 className="text-base font-display font-bold text-[#F5F8FF]">Active Announcements</h2>
                {data.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 rounded-xl bg-[#05080F] border border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-[#00CFFF]">{a.category}</p>
                      <p className="text-sm font-semibold text-[#F5F8FF] mt-0.5">{a.title}</p>
                      <p className="text-xs text-[#9AA9BE] mt-1">{a.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(a.id)}
                      className="p-1.5 text-[#9AA9BE] hover:text-red-400 cursor-pointer"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}


        </>
      )}

      {xpEditingUser && isOwnerAdmin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !savingXp) setXpEditingUser(null); }}>
          <form onSubmit={saveUserXp} className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1220] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#00CFFF]">Super Admin · User Control</p>
                <h2 className="mt-1 text-lg font-bold text-[#F5F8FF]">Set User XP</h2>
              </div>
              <button type="button" disabled={savingXp} onClick={() => setXpEditingUser(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40" aria-label="Close XP editor">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-[#9AA9BE]">Editing XP for <span className="font-semibold text-white">{xpEditingUser.name}</span>.</p>
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-slate-300">XP amount</span>
              <input autoFocus type="number" min="0" max="10000000" step="1" required value={xpInput} onChange={(e) => setXpInput(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-[#05080F] px-4 py-3 text-base text-white outline-none focus:border-[#00CFFF]" />
            </label>
            <p className="text-[11px] text-slate-500">Enter a whole number between 0 and 10,000,000.</p>
            <div className="flex gap-3 pt-1">
              <button type="button" disabled={savingXp} onClick={() => setXpEditingUser(null)} className="flex-1 rounded-xl border border-slate-700 px-4 py-3 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={savingXp || !/^\d+$/.test(xpInput.trim()) || Number(xpInput.trim()) > 10000000} className="flex-1 rounded-xl bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] px-4 py-3 text-sm font-bold text-[#05080F] disabled:cursor-not-allowed disabled:opacity-50">{savingXp ? 'Saving...' : 'Save XP'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
