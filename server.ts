import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import { db, initDatabase } from './server/db.ts';
import {
  CANONICAL_CATEGORIES,
  canonicalizeCategory,
  DIFFICULTY_XP,
  TIER_UNLOCK_XP,
} from './server/puzzles/index.ts';
import {
  computeLevelAndRank,
  createRateLimiter,
  hashPassword,
  isValidId,
  safeCompareStrings,
  sanitizeString,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/security.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

interface AuthedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    name: string;
    role: 'student' | 'admin';
  };
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const row = db
        .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
        .get(payload.uid) as { id: string; email: string; name: string; role: 'student' | 'admin' } | undefined;
      if (row) req.authUser = row;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const row = db
    .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
    .get(payload.uid) as { id: string; email: string; name: string; role: 'student' | 'admin' } | undefined;
  if (!row) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.authUser = row;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

function buildUserProfile(userId: string) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!user) return null;

  const xp = Number(user.xp || 0);
  const { level, rankTitle } = computeLevelAndRank(xp);

  const completedLessons = db
    .prepare('SELECT lesson_id FROM lesson_completions WHERE user_id = ?')
    .all(userId)
    .map((r) => String(r.lesson_id));

  const solvedPuzzles = db
    .prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?')
    .all(userId)
    .map((r) => String(r.puzzle_id));

  const totalAttempts = Number(user.total_attempts || 0);
  const correctAttempts = Number(user.correct_attempts || 0);
  const accuracyRate = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100;

  const stages = db
    .prepare('SELECT stage_order, required_xp_to_unlock, required_lessons_from_prev_stage FROM stages ORDER BY stage_order ASC')
    .all() as { stage_order: number; required_xp_to_unlock: number; required_lessons_from_prev_stage: number }[];

  let unlockedStageOrder = 1;
  if (user.role === 'admin') {
    unlockedStageOrder = 10;
  } else {
    for (const s of stages) {
      if (s.stage_order === 1) continue;
      const prevStageLessons = db
        .prepare('SELECT id FROM lessons WHERE stage_order = ?')
        .all(s.stage_order - 1)
        .map((r) => String(r.id));
      const completedPrevCount = prevStageLessons.filter((id) => completedLessons.includes(id)).length;
      const passedPrevExam = db
        .prepare(
          `SELECT COUNT(*) as c FROM exam_results er
           JOIN exams e ON e.id = er.exam_id
           WHERE er.user_id = ? AND e.stage_order = ? AND er.passed = 1`,
        )
        .get(userId, s.stage_order - 1) as { c: number };

      const meetsPrevLessons =
        prevStageLessons.length === 0 ||
        completedPrevCount >= s.required_lessons_from_prev_stage ||
        Number(passedPrevExam.c) > 0;

      if (xp >= s.required_xp_to_unlock && meetsPrevLessons) {
        unlockedStageOrder = s.stage_order;
      } else {
        break;
      }
    }
  }

  return {
    id: String(user.id),
    email: String(user.email),
    name: String(user.name),
    handle: String(user.handle),
    role: String(user.role) as 'student' | 'admin',
    xp,
    level,
    rankTitle,
    streak: Number(user.streak || 1),
    learningMinutes: Number(user.learning_minutes || 0),
    accuracyRate,
    totalAttempts,
    correctAttempts,
    completedLessonIds: completedLessons,
    solvedPuzzleIds: solvedPuzzles,
    earnedBadges: JSON.parse(String(user.earned_badges || '[]')) as string[],
    unlockedStageOrder,
    createdAt: String(user.created_at),
  };
}

function getRequiredXpForPuzzle(difficulty: string): number {
  return TIER_UNLOCK_XP[difficulty] ?? 0;
}

function isPuzzleUnlocked(userXp: number, userRole: string | undefined, difficulty: string): boolean {
  if (userRole === 'admin') return true;
  return userXp >= getRequiredXpForPuzzle(difficulty);
}

function computeAdjustedXp(baseXp: number, hintsRevealed: number): number {
  const clampedHints = Math.max(0, Math.min(3, hintsRevealed));
  const multiplier = Math.max(0.7, 1 - 0.1 * clampedHints);
  return Math.max(1, Math.round(baseXp * multiplier));
}

function awardBadgesAndXp(userId: string, extraXp: number): string[] {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!user) return [];

  const currentBadges = new Set<string>(JSON.parse(String(user.earned_badges || '[]')) as string[]);
  const solvedIds = db
    .prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?')
    .all(userId)
    .map((r) => String(r.puzzle_id));
  const lessonIds = db
    .prepare('SELECT lesson_id FROM lesson_completions WHERE user_id = ?')
    .all(userId)
    .map((r) => String(r.lesson_id));
  const passedExams = db
    .prepare('SELECT exam_id FROM exam_results WHERE user_id = ? AND passed = 1')
    .all(userId)
    .map((r) => String(r.exam_id));

  const solvedPuzzles = solvedIds.length
    ? (db
        .prepare(`SELECT id, category, is_ctf FROM puzzles WHERE id IN (${solvedIds.map(() => '?').join(',')})`)
        .all(...solvedIds) as { id: string; category: string; is_ctf: number }[])
    : [];

  const allPublished = db
    .prepare('SELECT id, category FROM puzzles WHERE is_published = 1')
    .all() as { id: string; category: string }[];

  const newlyEarned: string[] = [];
  let bonusXp = 0;

  const grant = (badgeId: string, xpAmt: number) => {
    if (!currentBadges.has(badgeId)) {
      currentBadges.add(badgeId);
      newlyEarned.push(badgeId);
      bonusXp += xpAmt;
    }
  };

  if (solvedIds.length >= 1) grant('badge-first-blood', 50);
  if (solvedIds.length >= 10) grant('badge-puzzle-explorer', 100);
  if (solvedIds.length >= 25) grant('badge-puzzle-veteran', 250);
  if (solvedIds.length >= 50) grant('badge-puzzle-master', 500);
  if (solvedIds.length >= 100) grant('badge-centurion', 1000);
  if (lessonIds.length >= 3) grant('badge-curriculum-initiate', 75);
  if (solvedPuzzles.filter((p) => canonicalizeCategory(p.category, p.id) === 'Networking').length >= 2) {
    grant('badge-packet-hawk', 120);
  }
  if (solvedPuzzles.filter((p) => canonicalizeCategory(p.category, p.id) === 'Web Application Security').length >= 2) {
    grant('badge-appsec-guardian', 150);
  }
  if (solvedPuzzles.filter((p) => p.is_ctf === 1).length >= 3) grant('badge-ctf-striker', 200);
  if (passedExams.length >= 1) grant('badge-exam-scholar', 200);
  if (Number(user.streak || 1) >= 3) grant('badge-streak-3', 100);
  if (passedExams.includes('exam-master-comprehensive')) grant('badge-master-architect', 500);

  // Category mastery badge check
  const solvedSet = new Set(solvedIds);
  for (const cat of CANONICAL_CATEGORIES) {
    const catItems = allPublished.filter((p) => canonicalizeCategory(p.category, p.id) === cat.category);
    if (catItems.length >= 10 && catItems.every((p) => solvedSet.has(p.id))) {
      grant('badge-category-master', 300);
      break;
    }
  }

  const totalAdd = extraXp + bonusXp;
  db.prepare('UPDATE users SET xp = xp + ?, weekly_xp = weekly_xp + ?, earned_badges = ? WHERE id = ?').run(
    totalAdd,
    totalAdd,
    JSON.stringify(Array.from(currentBadges)),
    userId,
  );
  return newlyEarned;
}

function updateUserStreakOnActivity(userId: string): void {
  const row = db.prepare('SELECT streak, last_active_date FROM users WHERE id = ?').get(userId) as
    | { streak: number; last_active_date: string }
    | undefined;
  if (!row) return;
  const today = new Date().toISOString().slice(0, 10);
  if (row.last_active_date === today) return;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextStreak = row.last_active_date === yesterday ? Number(row.streak || 1) + 1 : 1;
  db.prepare('UPDATE users SET streak = ?, last_active_date = ? WHERE id = ?').run(nextStreak, today, userId);
}

const authLimiter = createRateLimiter('auth', 25, 60_000);
const verifyLimiter = createRateLimiter('verify', 60, 60_000);
const aiLimiter = createRateLimiter('ai', 20, 60_000);

// ─── AUTHENTICATION ROUTES ──────────────────────────────────────────────────

app.get('/api/auth/bootstrap-status', (_req, res) => {
  const adminRow = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
  res.json({
    adminExists: Number(adminRow.c) > 0,
    envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0),
  });
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const name = sanitizeString(req.body?.name, 80);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const handleInput = sanitizeString(req.body?.handle, 40).replace(/[^a-zA-Z0-9_-]/g, '');

    if (!email || !email.includes('@') || !name || password.length < 8) {
      res.status(400).json({ error: 'Valid email, name, and password (8+ characters) are required.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
    const handle = handleInput || `${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'operator'}_${id.slice(-4)}`;
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, email, name, handle, password_hash, role, xp, weekly_xp, streak, last_active_date, created_at)
      VALUES (?, ?, ?, ?, ?, 'student', 0, 0, 1, ?, ?)
    `).run(id, email, name, handle, passwordHash, now.slice(0, 10), now);

    const token = signSessionToken(id, 'student');
    res.status(201).json({ token, user: buildUserProfile(id) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed.' });
  }
});

app.post('/api/auth/claim-admin', authLimiter, async (req, res) => {
  try {
    const existingAdmin = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
    if (Number(existingAdmin.c) > 0) {
      res.status(403).json({ error: 'Administrator account has already been claimed. Sign in with your admin credentials.' });
      return;
    }

    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const name = sanitizeString(req.body?.name, 80) || 'Platform Administrator';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = process.env.ADMIN_PASSCODE || '';
    const providedPasscode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    if (envPasscode && !safeCompareStrings(providedPasscode, envPasscode)) {
      res.status(403).json({ error: 'Invalid server administrator passcode.' });
      return;
    }

    if (!email || !email.includes('@') || password.length < 8) {
      res.status(400).json({ error: 'Valid admin email and password (8+ characters) are required.' });
      return;
    }

    const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingEmail) {
      res.status(409).json({ error: 'This email is already registered as a student. Use a distinct admin email.' });
      return;
    }

    const id = `adm_${crypto.randomUUID().slice(0, 12)}`;
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, email, name, handle, password_hash, role, xp, weekly_xp, streak, last_active_date, created_at)
      VALUES (?, ?, ?, 'cq_admin', ?, 'admin', 3000, 0, 1, ?, ?)
    `).run(id, email, name, passwordHash, now.slice(0, 10), now);

    const token = signSessionToken(id, 'admin');
    res.status(201).json({ token, user: buildUserProfile(id) });
  } catch (err) {
    console.error('Claim admin error:', err);
    res.status(500).json({ error: 'Failed to initialize admin account.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db.prepare('SELECT id, password_hash, role FROM users WHERE email = ?').get(email) as
      | { id: string; password_hash: string; role: 'student' | 'admin' }
      | undefined;

    if (!row || !(await verifyPassword(password, row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    updateUserStreakOnActivity(row.id);
    const token = signSessionToken(row.id, row.role);
    res.json({ token, user: buildUserProfile(row.id) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Sign-in failed.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: buildUserProfile(req.authUser!.id) });
});

// ─── CURRICULUM & KNOWLEDGE LIBRARY ─────────────────────────────────────────

app.get('/api/curriculum', optionalAuth, (_req: AuthedRequest, res) => {
  const stages = db
    .prepare('SELECT * FROM stages WHERE is_published = 1 ORDER BY stage_order ASC')
    .all()
    .map((s) => ({
      id: String(s.id),
      order: Number(s.stage_order),
      title: String(s.title),
      subtitle: String(s.subtitle),
      description: String(s.description),
      requiredXpToUnlock: Number(s.required_xp_to_unlock),
      requiredLessonsFromPrevStage: Number(s.required_lessons_from_prev_stage),
      topics: JSON.parse(String(s.topics_json)) as string[],
      isPublished: Boolean(s.is_published),
    }));

  const lessons = db
    .prepare('SELECT content_json, is_published FROM lessons WHERE is_published = 1 ORDER BY stage_order ASC')
    .all()
    .map((l) => JSON.parse(String(l.content_json)));

  const badges = db.prepare('SELECT * FROM badges ORDER BY xp_bonus ASC').all().map((b) => ({
    id: String(b.id),
    title: String(b.title),
    description: String(b.description),
    criteria: String(b.criteria),
    tier: String(b.tier),
    xpBonus: Number(b.xp_bonus),
  }));

  const announcements = db
    .prepare('SELECT * FROM announcements WHERE is_active = 1 ORDER BY created_at DESC LIMIT 6')
    .all()
    .map((a) => ({
      id: String(a.id),
      title: String(a.title),
      body: String(a.body),
      category: String(a.category),
      createdAt: String(a.created_at),
      isActive: Boolean(a.is_active),
    }));

  const totalStats = {
    totalStages: stages.length,
    totalLessons: lessons.length,
    totalPuzzles: Number((db.prepare('SELECT COUNT(*) as c FROM puzzles WHERE is_published = 1').get() as { c: number }).c),
    totalExams: Number((db.prepare('SELECT COUNT(*) as c FROM exams WHERE is_published = 1').get() as { c: number }).c),
  };

  res.json({ stages, lessons, badges, announcements, stats: totalStats });
});

app.post('/api/lessons/:id/complete', requireAuth, (req: AuthedRequest, res) => {
  const lessonId = req.params.id;
  if (!isValidId(lessonId)) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }

  const lesson = db.prepare('SELECT id, xp_reward, estimated_minutes FROM lessons WHERE id = ?').get(lessonId) as
    | { id: string; xp_reward: number; estimated_minutes: number }
    | undefined;
  if (!lesson) {
    res.status(404).json({ error: 'Lesson not found.' });
    return;
  }

  const userId = req.authUser!.id;
  const already = db
    .prepare('SELECT lesson_id FROM lesson_completions WHERE user_id = ? AND lesson_id = ?')
    .get(userId, lessonId);

  let xpAwarded = 0;
  let newBadges: string[] = [];
  if (!already) {
    db.prepare('INSERT INTO lesson_completions (user_id, lesson_id, completed_at) VALUES (?, ?, ?)').run(
      userId,
      lessonId,
      new Date().toISOString(),
    );
    db.prepare('UPDATE users SET learning_minutes = learning_minutes + ? WHERE id = ?').run(
      Number(lesson.estimated_minutes || 30),
      userId,
    );
    xpAwarded = Number(lesson.xp_reward || 100);
    updateUserStreakOnActivity(userId);
    newBadges = awardBadgesAndXp(userId, xpAwarded);
  }

  res.json({
    alreadyCompleted: Boolean(already),
    xpAwarded,
    newBadges,
    user: buildUserProfile(userId),
  });
});

// ─── PUZZLES & CTF ARENA (SERVER-SIDE VERIFICATION) ─────────────────────────

app.get('/api/puzzles', optionalAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser?.id;
  const userRole = req.authUser?.role;
  const userXp = userId
    ? Number(((db.prepare('SELECT xp FROM users WHERE id = ?').get(userId) as { xp: number } | undefined)?.xp) || 0)
    : 0;

  const solvedSet = new Set<string>(
    userId
      ? db
          .prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?')
          .all(userId)
          .map((r) => String(r.puzzle_id))
      : [],
  );

  const hintsMap = new Map<string, number>();
  if (userId) {
    const hRows = db
      .prepare('SELECT puzzle_id, hints_revealed FROM puzzle_hints_used WHERE user_id = ?')
      .all(userId) as { puzzle_id: string; hints_revealed: number }[];
    for (const h of hRows) hintsMap.set(h.puzzle_id, Number(h.hints_revealed || 0));
  }

  const rows = db.prepare('SELECT * FROM puzzles WHERE is_published = 1 ORDER BY stage_order ASC, code ASC').all();
  const puzzles = rows.map((p) => {
    const id = String(p.id);
    const difficulty = String(p.difficulty);
    const solved = solvedSet.has(id);
    const unlocked = isPuzzleUnlocked(userXp, userRole, difficulty);
    const requiredXpToUnlock = getRequiredXpForPuzzle(difficulty);
    const hintsRevealed = hintsMap.get(id) ?? 0;
    const allHints = JSON.parse(String(p.hints_json)) as string[];
    const visibleHints = userRole === 'admin' || solved ? allHints : allHints.slice(0, hintsRevealed);
    const baseXp = Number(p.xp_reward);
    const adjustedXpReward = computeAdjustedXp(baseXp, hintsRevealed);

    return {
      id,
      code: String(p.code),
      topic: String(p.topic),
      subtopic: String(p.subtopic),
      stageOrder: Number(p.stage_order),
      difficulty,
      category: String(p.category),
      canonicalCategory: canonicalizeCategory(String(p.category), id),
      challengeType: String(p.challenge_type),
      title: String(p.title),
      description: String(p.description),
      learningObjective: String(p.learning_objective),
      estimatedMinutes: Number(p.estimated_minutes || 10),
      artifact: p.artifact ? String(p.artifact) : undefined,
      terminalSim: p.terminal_sim_json ? JSON.parse(String(p.terminal_sim_json)) : undefined,
      options: p.options_json ? (JSON.parse(String(p.options_json)) as string[]) : undefined,
      inputPlaceholder: p.input_placeholder ? String(p.input_placeholder) : undefined,
      hints: visibleHints,
      totalHints: allHints.length,
      hintsUsedByUser: hintsRevealed,
      xpReward: baseXp,
      adjustedXpReward,
      isCtf: Boolean(p.is_ctf),
      isDaily: Boolean(p.is_daily),
      isWeekly: Boolean(p.is_weekly),
      isTimed: Boolean(p.is_timed),
      relatedIds: JSON.parse(String(p.related_ids_json || '[]')) as string[],
      relatedLessonId: p.related_lesson_id ? String(p.related_lesson_id) : undefined,
      nextPuzzleId: p.next_puzzle_id ? String(p.next_puzzle_id) : undefined,
      solveCount: Number(p.solve_count || 0),
      isPublished: Boolean(p.is_published),
      isUnlocked: unlocked,
      requiredXpToUnlock,
      solvedByUser: solved,
      solutionExplanation: solved || userRole === 'admin' ? String(p.solution_explanation) : undefined,
      stepByStepSolution:
        solved || userRole === 'admin'
          ? (JSON.parse(String(p.step_by_step_json || '[]')) as string[])
          : undefined,
    };
  });

  const categories = CANONICAL_CATEGORIES.map((meta) => {
    const items = puzzles.filter((p) => p.canonicalCategory === meta.category);
    const solvedCount = items.filter((p) => p.solvedByUser).length;
    const unlockedCount = items.filter((p) => p.isUnlocked).length;
    return {
      category: meta.category,
      stageOrder: meta.stageOrder,
      description: meta.description,
      totalPuzzles: items.length,
      solvedPuzzles: solvedCount,
      unlockedPuzzles: unlockedCount,
      masteryPercent: items.length > 0 ? Math.round((solvedCount / items.length) * 100) : 0,
      difficultyBreakdown: {
        Beginner: items.filter((p) => p.difficulty === 'Beginner' || p.difficulty === 'Easy').length,
        Intermediate: items.filter((p) => p.difficulty === 'Intermediate').length,
        Advanced: items.filter((p) => p.difficulty === 'Advanced' || p.difficulty === 'Expert').length,
        Master: items.filter((p) => p.difficulty === 'Master').length,
      },
      relatedLessonId: meta.relatedLessonId,
    };
  });

  const attempts = userId
    ? db
        .prepare(
          `SELECT a.id, a.puzzle_id, p.code as puzzle_code, p.title as puzzle_title, p.category, p.difficulty,
                  a.is_correct, a.hints_used, a.xp_awarded, a.elapsed_seconds, a.created_at
           FROM puzzle_attempts a
           JOIN puzzles p ON p.id = a.puzzle_id
           WHERE a.user_id = ?
           ORDER BY a.created_at DESC
           LIMIT 40`,
        )
        .all(userId)
        .map((a) => ({
          id: String(a.id),
          puzzleId: String(a.puzzle_id),
          puzzleCode: String(a.puzzle_code),
          puzzleTitle: String(a.puzzle_title),
          category: canonicalizeCategory(String(a.category), String(a.puzzle_id)),
          difficulty: String(a.difficulty),
          isCorrect: Boolean(a.is_correct),
          hintsUsed: Number(a.hints_used || 0),
          xpAwarded: Number(a.xp_awarded || 0),
          elapsedSeconds: Number(a.elapsed_seconds || 0),
          createdAt: String(a.created_at),
        }))
    : [];

  res.json({ puzzles, categories, attempts });
});

app.post('/api/puzzles/:id/hint', requireAuth, (req: AuthedRequest, res) => {
  const puzzleId = req.params.id;
  if (!isValidId(puzzleId)) {
    res.status(400).json({ error: 'Invalid puzzle ID.' });
    return;
  }

  const puzzle = db.prepare('SELECT id, difficulty, hints_json, xp_reward FROM puzzles WHERE id = ? AND is_published = 1').get(puzzleId) as
    | { id: string; difficulty: string; hints_json: string; xp_reward: number }
    | undefined;
  if (!puzzle) {
    res.status(404).json({ error: 'Challenge not found.' });
    return;
  }

  const userId = req.authUser!.id;
  const userRow = db.prepare('SELECT xp, role FROM users WHERE id = ?').get(userId) as { xp: number; role: string };
  if (!isPuzzleUnlocked(Number(userRow.xp || 0), userRow.role, puzzle.difficulty)) {
    const reqXp = getRequiredXpForPuzzle(puzzle.difficulty);
    res.status(403).json({ error: `This ${puzzle.difficulty} challenge unlocks at ${reqXp} XP.` });
    return;
  }

  const allHints = JSON.parse(puzzle.hints_json) as string[];
  const existing = db
    .prepare('SELECT hints_revealed FROM puzzle_hints_used WHERE user_id = ? AND puzzle_id = ?')
    .get(userId, puzzleId) as { hints_revealed: number } | undefined;

  const currentCount = existing ? Number(existing.hints_revealed || 0) : 0;
  const nextCount = Math.min(allHints.length, currentCount + 1);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO puzzle_hints_used (user_id, puzzle_id, hints_revealed, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, puzzle_id) DO UPDATE SET hints_revealed = excluded.hints_revealed, updated_at = excluded.updated_at`,
  ).run(userId, puzzleId, nextCount, now);

  res.json({
    hintsRevealed: nextCount,
    hints: allHints.slice(0, nextCount),
    adjustedXpReward: computeAdjustedXp(Number(puzzle.xp_reward || 100), nextCount),
  });
});

app.post('/api/puzzles/:id/verify', requireAuth, verifyLimiter, (req: AuthedRequest, res) => {
  const puzzleId = req.params.id;
  if (!isValidId(puzzleId)) {
    res.status(400).json({ error: 'Invalid puzzle ID.' });
    return;
  }

  const answer = sanitizeString(req.body?.answer, 500);
  if (!answer) {
    res.status(400).json({ error: 'Please submit an answer before verifying.' });
    return;
  }

  const elapsedSeconds = Math.max(0, Math.min(7200, Math.round(Number(req.body?.elapsedSeconds || 0))));

  const puzzle = db.prepare('SELECT * FROM puzzles WHERE id = ? AND is_published = 1').get(puzzleId) as
    | Record<string, unknown>
    | undefined;
  if (!puzzle) {
    res.status(404).json({ error: 'Challenge not found.' });
    return;
  }

  const userId = req.authUser!.id;
  const userRow = db.prepare('SELECT xp, role FROM users WHERE id = ?').get(userId) as { xp: number; role: string };
  const difficulty = String(puzzle.difficulty);
  if (!isPuzzleUnlocked(Number(userRow.xp || 0), userRow.role, difficulty)) {
    const reqXp = getRequiredXpForPuzzle(difficulty);
    res.status(403).json({
      error: `Locked tier: earn ${reqXp} XP to unlock ${difficulty} challenges.`,
    });
    return;
  }

  const accepted = JSON.parse(String(puzzle.accepted_answers_json)) as string[];
  const normalizedUser = answer.trim().toLowerCase();
  const isCorrect = accepted.some((acc) => acc.trim().toLowerCase() === normalizedUser);

  const hintRow = db
    .prepare('SELECT hints_revealed FROM puzzle_hints_used WHERE user_id = ? AND puzzle_id = ?')
    .get(userId, puzzleId) as { hints_revealed: number } | undefined;
  const hintsUsed = hintRow ? Number(hintRow.hints_revealed || 0) : 0;

  db.prepare(
    'UPDATE users SET total_attempts = total_attempts + 1, correct_attempts = correct_attempts + ?, learning_minutes = learning_minutes + 5 WHERE id = ?',
  ).run(isCorrect ? 1 : 0, userId);

  const now = new Date().toISOString();

  if (!isCorrect) {
    db.prepare(
      'INSERT INTO puzzle_attempts (id, user_id, puzzle_id, is_correct, hints_used, xp_awarded, elapsed_seconds, created_at) VALUES (?, ?, ?, 0, ?, 0, ?, ?)',
    ).run(`att_${crypto.randomUUID().slice(0, 12)}`, userId, puzzleId, hintsUsed, elapsedSeconds, now);

    res.json({
      correct: false,
      feedback: 'Not quite right. Review the challenge objective or reveal the next progressive hint.',
      user: buildUserProfile(userId),
    });
    return;
  }

  const alreadySolved = db
    .prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ? AND puzzle_id = ?')
    .get(userId, puzzleId);

  let xpAwarded = 0;
  let newBadges: string[] = [];
  if (!alreadySolved) {
    db.prepare('INSERT INTO puzzle_solves (user_id, puzzle_id, solved_at) VALUES (?, ?, ?)').run(
      userId,
      puzzleId,
      now,
    );
    db.prepare('UPDATE puzzles SET solve_count = solve_count + 1 WHERE id = ?').run(puzzleId);
    xpAwarded = computeAdjustedXp(Number(puzzle.xp_reward || 100), hintsUsed);
    updateUserStreakOnActivity(userId);
    newBadges = awardBadgesAndXp(userId, xpAwarded);
  }

  db.prepare(
    'INSERT INTO puzzle_attempts (id, user_id, puzzle_id, is_correct, hints_used, xp_awarded, elapsed_seconds, created_at) VALUES (?, ?, ?, 1, ?, ?, ?, ?)',
  ).run(`att_${crypto.randomUUID().slice(0, 12)}`, userId, puzzleId, hintsUsed, xpAwarded, elapsedSeconds, now);

  const stepByStepSolution = JSON.parse(String(puzzle.step_by_step_json || '[]')) as string[];

  res.json({
    correct: true,
    alreadySolved: Boolean(alreadySolved),
    xpAwarded,
    hintsUsed,
    newBadges,
    solutionExplanation: String(puzzle.solution_explanation),
    stepByStepSolution,
    relatedLessonId: puzzle.related_lesson_id ? String(puzzle.related_lesson_id) : undefined,
    nextPuzzleId: puzzle.next_puzzle_id ? String(puzzle.next_puzzle_id) : undefined,
    feedback: alreadySolved
      ? 'Verified! You already earned XP for this challenge.'
      : hintsUsed > 0
        ? `Challenge verified! +${xpAwarded} XP awarded (${hintsUsed} hint${hintsUsed > 1 ? 's' : ''} applied).`
        : `Challenge verified with zero hints! Full +${xpAwarded} XP awarded.`,
    user: buildUserProfile(userId),
  });
});

app.post('/api/puzzles/:id/reveal-solution', requireAuth, (req: AuthedRequest, res) => {
  const puzzleId = req.params.id;
  if (!isValidId(puzzleId)) {
    res.status(400).json({ error: 'Invalid puzzle ID.' });
    return;
  }
  const puzzle = db
    .prepare('SELECT difficulty, solution_explanation, step_by_step_json FROM puzzles WHERE id = ?')
    .get(puzzleId) as
    | { difficulty: string; solution_explanation: string; step_by_step_json: string }
    | undefined;
  if (!puzzle) {
    res.status(404).json({ error: 'Challenge not found.' });
    return;
  }
  const userRow = db.prepare('SELECT xp, role FROM users WHERE id = ?').get(req.authUser!.id) as {
    xp: number;
    role: string;
  };
  if (!isPuzzleUnlocked(Number(userRow.xp || 0), userRow.role, puzzle.difficulty)) {
    res.status(403).json({ error: 'Unlock this difficulty tier first before viewing its walkthrough.' });
    return;
  }
  res.json({
    solutionExplanation: puzzle.solution_explanation,
    stepByStepSolution: JSON.parse(puzzle.step_by_step_json || '[]'),
  });
});

// ─── PRACTICAL LABS VERIFICATION ────────────────────────────────────────────

const LAB_ANSWER_KEYS: Record<string, { answers: string[]; xp: number; explanation: string }> = {
  'lab-linux-terminal': {
    answers: ['CYBERQUEST{env_secret_audit_402}', 'env_secret_audit_402'],
    xp: 120,
    explanation: 'You located the misconfigured `.env.bak` service credential artifact inside `/opt/app-staging/` using standard Linux enumeration commands.',
  },
  'lab-packet-inspector': {
    answers: ['203.0.113.99', '198.51.100.42:8443'],
    xp: 130,
    explanation: 'Frame #4 contained plaintext `Authorization: Basic` credentials exfiltrated to `203.0.113.99` over unencrypted HTTP.',
  },
  'lab-web-sqli': {
    answers: ["' OR 1=1 --", "' or 1=1 --", "' OR '1'='1' --"],
    xp: 140,
    explanation: 'Demonstrated how unparameterized string concatenation breaks query predicates inside the isolated lab simulator, and verified parameterized remediation.',
  },
  'lab-forensics-ioc': {
    answers: ['4d5a9000', 'mz', '185.220.101.45'],
    xp: 150,
    explanation: 'Identified the PE executable magic header (`4D 5A` / `MZ`) and extracted the unauthorized outbound beacon IP from the incident log.',
  },
};

app.get('/api/labs/status', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT lab_id, xp_awarded, completed_at FROM lab_completions WHERE user_id = ?')
    .all(req.authUser!.id);
  res.json({ completions: rows });
});

app.post('/api/labs/:labId/verify', requireAuth, verifyLimiter, (req: AuthedRequest, res) => {
  const labId = req.params.labId;
  const spec = LAB_ANSWER_KEYS[labId];
  if (!spec) {
    res.status(404).json({ error: 'Lab module not found.' });
    return;
  }

  const answer = sanitizeString(req.body?.answer, 200).toLowerCase();
  if (!answer) {
    res.status(400).json({ error: 'Enter the lab finding or flag to verify.' });
    return;
  }

  const isCorrect = spec.answers.some((a) => a.toLowerCase() === answer);
  if (!isCorrect) {
    res.json({ correct: false, feedback: 'Finding does not match the expected lab evidence. Inspect the lab artifacts again.' });
    return;
  }

  const userId = req.authUser!.id;
  const exists = db
    .prepare('SELECT lab_id FROM lab_completions WHERE user_id = ? AND lab_id = ?')
    .get(userId, labId);

  let xpAwarded = 0;
  let newBadges: string[] = [];
  if (!exists) {
    db.prepare('INSERT INTO lab_completions (user_id, lab_id, xp_awarded, completed_at) VALUES (?, ?, ?, ?)').run(
      userId,
      labId,
      spec.xp,
      new Date().toISOString(),
    );
    db.prepare('UPDATE users SET learning_minutes = learning_minutes + 15 WHERE id = ?').run(userId);
    xpAwarded = spec.xp;
    updateUserStreakOnActivity(userId);
    newBadges = awardBadgesAndXp(userId, xpAwarded);
  }

  res.json({
    correct: true,
    alreadyCompleted: Boolean(exists),
    xpAwarded,
    newBadges,
    explanation: spec.explanation,
    user: buildUserProfile(userId),
  });
});

// ─── EXAMINATION CENTRE ─────────────────────────────────────────────────────

app.get('/api/exams', optionalAuth, (req: AuthedRequest, res) => {
  const rows = db.prepare('SELECT * FROM exams WHERE is_published = 1 ORDER BY stage_order ASC').all();
  const exams = rows.map((ex) => {
    const rawQuestions = JSON.parse(String(ex.questions_json)) as {
      id: string;
      prompt: string;
      options: string[];
      difficulty: string;
      topicTag: string;
      isPractical?: boolean;
    }[];

    // Strip correctIndex and explanation before sending to client, and shuffle order deterministically/randomly per fetch
    const shuffled = [...rawQuestions]
      .sort(() => Math.random() - 0.5)
      .map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: q.options,
        difficulty: q.difficulty,
        topicTag: q.topicTag,
        isPractical: Boolean(q.isPractical),
      }));

    return {
      id: String(ex.id),
      title: String(ex.title),
      description: String(ex.description),
      scopeType: String(ex.scope_type),
      stageOrder: ex.stage_order !== null ? Number(ex.stage_order) : undefined,
      topicId: ex.topic_id ? String(ex.topic_id) : undefined,
      timeLimitMinutes: Number(ex.time_limit_minutes),
      passingScorePercent: Number(ex.passing_score_percent),
      xpReward: Number(ex.xp_reward),
      questionCount: shuffled.length,
      questions: shuffled,
      isPublished: Boolean(ex.is_published),
    };
  });

  let results: unknown[] = [];
  if (req.authUser) {
    results = db
      .prepare('SELECT * FROM exam_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
      .all(req.authUser.id)
      .map((r) => ({
        id: String(r.id),
        examId: String(r.exam_id),
        examTitle: String(r.exam_title),
        userId: String(r.user_id),
        scorePercent: Number(r.score_percent),
        correctCount: Number(r.correct_count),
        totalQuestions: Number(r.total_questions),
        passed: Boolean(r.passed),
        xpAwarded: Number(r.xp_awarded),
        durationSeconds: Number(r.duration_seconds),
        createdAt: String(r.created_at),
      }));
  }

  res.json({ exams, results });
});

app.post('/api/exams/:id/submit', requireAuth, verifyLimiter, (req: AuthedRequest, res) => {
  const examId = req.params.id;
  if (!isValidId(examId)) {
    res.status(400).json({ error: 'Invalid exam ID.' });
    return;
  }

  const exam = db.prepare('SELECT * FROM exams WHERE id = ? AND is_published = 1').get(examId) as
    | Record<string, unknown>
    | undefined;
  if (!exam) {
    res.status(404).json({ error: 'Examination not found.' });
    return;
  }

  const answersMap = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<
    string,
    number
  >;
  const durationSeconds = Math.max(1, Math.min(7200, Number(req.body?.durationSeconds || 60)));

  const questions = JSON.parse(String(exam.questions_json)) as {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];

  let correctCount = 0;
  const feedback = questions.map((q) => {
    const selectedIndex = typeof answersMap[q.id] === 'number' ? answersMap[q.id] : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;
    return {
      questionId: q.id,
      prompt: q.prompt,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const totalQuestions = questions.length || 1;
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const passed = scorePercent >= Number(exam.passing_score_percent);

  const userId = req.authUser!.id;
  const alreadyPassed = db
    .prepare('SELECT id FROM exam_results WHERE user_id = ? AND exam_id = ? AND passed = 1')
    .get(userId, examId);

  const xpAwarded = passed && !alreadyPassed ? Number(exam.xp_reward || 200) : 0;
  const resultId = `res_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO exam_results (id, exam_id, exam_title, user_id, score_percent, correct_count, total_questions, passed, xp_awarded, duration_seconds, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resultId,
    examId,
    String(exam.title),
    userId,
    scorePercent,
    correctCount,
    totalQuestions,
    passed ? 1 : 0,
    xpAwarded,
    durationSeconds,
    now,
  );

  db.prepare(
    'UPDATE users SET total_attempts = total_attempts + ?, correct_attempts = correct_attempts + ?, learning_minutes = learning_minutes + ? WHERE id = ?',
  ).run(totalQuestions, correctCount, Math.max(1, Math.round(durationSeconds / 60)), userId);

  updateUserStreakOnActivity(userId);
  const newBadges = awardBadgesAndXp(userId, xpAwarded);

  res.json({
    result: {
      id: resultId,
      examId,
      examTitle: String(exam.title),
      userId,
      scorePercent,
      correctCount,
      totalQuestions,
      passed,
      xpAwarded,
      durationSeconds,
      createdAt: now,
      feedback,
    },
    newBadges,
    user: buildUserProfile(userId),
  });
});

// ─── NOTES & LEADERBOARD ────────────────────────────────────────────────────

app.get('/api/notes', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100')
    .all(req.authUser!.id)
    .map((n) => ({
      id: String(n.id),
      userId: String(n.user_id),
      topicId: n.topic_id ? String(n.topic_id) : undefined,
      title: String(n.title),
      content: String(n.content),
      updatedAt: String(n.updated_at),
    }));
  res.json({ notes: rows });
});

app.post('/api/notes', requireAuth, (req: AuthedRequest, res) => {
  const title = sanitizeString(req.body?.title, 140);
  const content = sanitizeString(req.body?.content, 8000);
  const topicId = req.body?.topicId && isValidId(req.body.topicId) ? req.body.topicId : null;

  if (!title || !content) {
    res.status(400).json({ error: 'Note title and content are required.' });
    return;
  }

  const id = `note_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  db.prepare('INSERT INTO notes (id, user_id, topic_id, title, content, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    req.authUser!.id,
    topicId,
    title,
    content,
    now,
  );
  res.status(201).json({
    note: { id, userId: req.authUser!.id, topicId: topicId ?? undefined, title, content, updatedAt: now },
  });
});

app.delete('/api/notes/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = req.params.id;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid note ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(id, req.authUser!.id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.get('/api/leaderboard', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.handle, u.xp, u.weekly_xp, u.streak, u.total_attempts, u.correct_attempts,
        (SELECT COUNT(*) FROM puzzle_solves ps WHERE ps.user_id = u.id) as solved_count
       FROM users u
       WHERE u.role = 'student'
       ORDER BY u.xp DESC
       LIMIT 50`,
    )
    .all();

  const entries = rows.map((r) => {
    const xp = Number(r.xp || 0);
    const { level, rankTitle } = computeLevelAndRank(xp);
    const totalAttempts = Number(r.total_attempts || 0);
    const correctAttempts = Number(r.correct_attempts || 0);
    return {
      id: String(r.id),
      name: String(r.name),
      handle: String(r.handle),
      xp,
      weeklyXp: Number(r.weekly_xp || 0),
      level,
      rankTitle,
      streak: Number(r.streak || 1),
      solvedCount: Number(r.solved_count || 0),
      accuracyRate: totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100,
    };
  });

  res.json({ entries });
});

// ─── AI CYBERSECURITY TUTOR (GOOGLE GEMINI INTERACTIONS API) ────────────────

app.post('/api/ai/tutor', aiLimiter, optionalAuth, async (req: AuthedRequest, res) => {
  try {
    if (!aiClient) {
      res.status(503).json({
        error: 'Gemini AI Tutor is not yet configured. Add GEMINI_API_KEY in the Settings > Secrets panel.',
      });
      return;
    }

    const prompt = sanitizeString(req.body?.prompt, 3000);
    const mode = sanitizeString(req.body?.mode, 40) || 'explain';
    const contextTopic = sanitizeString(req.body?.contextTopic, 200);
    const revealFull = Boolean(req.body?.revealFull);
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

    if (!prompt) {
      res.status(400).json({ error: 'Please enter a cybersecurity question or topic.' });
      return;
    }

    // Build adaptive learner telemetry summary if signed in (never exposes unrevealed answer keys)
    let learnerAdaptiveContext = '';
    let performanceSummary: {
      xp: number;
      accuracyRate: number;
      recommendedDifficulty: string;
      weakCategories: string[];
    } | null = null;

    if (req.authUser) {
      const uRow = db
        .prepare('SELECT xp, total_attempts, correct_attempts FROM users WHERE id = ?')
        .get(req.authUser.id) as { xp: number; total_attempts: number; correct_attempts: number } | undefined;
      const xp = Number(uRow?.xp || 0);
      const totalAtt = Number(uRow?.total_attempts || 0);
      const correctAtt = Number(uRow?.correct_attempts || 0);
      const accuracyRate = totalAtt > 0 ? Math.round((correctAtt / totalAtt) * 100) : 100;

      const recommendedDifficulty =
        xp >= 2200 ? 'Master' : xp >= 1000 ? 'Advanced' : xp >= 300 ? 'Intermediate' : 'Beginner';

      const solvedSet = new Set(
        db
          .prepare('SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?')
          .all(req.authUser.id)
          .map((r) => String(r.puzzle_id)),
      );

      const recentWrong = db
        .prepare(
          `SELECT p.id, p.category, COUNT(*) as fails
           FROM puzzle_attempts a
           JOIN puzzles p ON p.id = a.puzzle_id
           WHERE a.user_id = ? AND a.is_correct = 0
           GROUP BY p.category
           ORDER BY fails DESC
           LIMIT 3`,
        )
        .all(req.authUser.id) as { id: string; category: string; fails: number }[];

      const allPublished = db
        .prepare('SELECT id, category FROM puzzles WHERE is_published = 1')
        .all() as { id: string; category: string }[];

      const weakCats = new Set<string>(recentWrong.map((w) => canonicalizeCategory(w.category, w.id)));
      if (weakCats.size < 2) {
        const sortedByLowestCompletion = CANONICAL_CATEGORIES.map((c) => {
          const items = allPublished.filter((p) => canonicalizeCategory(p.category, p.id) === c.category);
          const solved = items.filter((p) => solvedSet.has(p.id)).length;
          return { category: c.category, ratio: items.length ? solved / items.length : 1 };
        }).sort((a, b) => a.ratio - b.ratio);
        for (const item of sortedByLowestCompletion.slice(0, 2)) {
          weakCats.add(item.category);
        }
      }

      const weakCategories = Array.from(weakCats).slice(0, 3);
      performanceSummary = { xp, accuracyRate, recommendedDifficulty, weakCategories };
      learnerAdaptiveContext = `Learner Telemetry: XP=${xp}, Overall Accuracy=${accuracyRate}%, Unlocked Recommended Difficulty=${recommendedDifficulty}, Solved Puzzles=${solvedSet.size}, Priority Weak/Low-Coverage Topics=${weakCategories.join(', ')}.`;
    }

    const cfgRow = db.prepare('SELECT * FROM ai_config WHERE id = ?').get('default') as
      | { model: string; thinking_level: 'low' | 'medium' | 'high'; hint_first_mode: number; custom_system_directive: string }
      | undefined;

    const model = cfgRow?.model || 'gemini-4-hydrogen';
    const thinkingLevel = cfgRow?.thinking_level || 'medium';
    const hintFirst = cfgRow ? Boolean(cfgRow.hint_first_mode) : true;
    const customDirective = cfgRow?.custom_system_directive || '';

    const systemInstruction = [
      'You are the CyberQuest AI Cybersecurity Tutor teaching learners from absolute beginner to master level.',
      'Teach concepts step-by-step with crystal clarity, technical accuracy, and defensive ethics.',
      'Strictly restrict offensive security guidance to authorized isolated labs and educational defense.',
      hintFirst && !revealFull
        ? 'PEDAGOGICAL RULE: Never reveal the complete final solution or CTF flag immediately when the learner asks for a hint or wrong-answer help. Give a structured progressive hint and guiding question first unless the learner explicitly requests the full explanation.'
        : 'Provide a thorough step-by-step explanation including root cause, command breakdown, and secure remediation.',
      mode === 'practice-question'
        ? 'ADAPTIVE PRACTICE GENERATION: Create 1-2 original hands-on mini practice questions calibrated to the learner’s current unlocked tier and priority weak topics, including an interactive artifact (code/log/hex/packet) and a hidden-style check prompt.'
        : '',
      mode === 'weak-topics' || mode === 'study-plan'
        ? 'WEAK-TOPIC REVISION: Directly diagnose the learner’s weak/low-coverage topics from their telemetry, recommend specific CyberQuest curriculum stages & puzzle categories, and provide a concise actionable study drill.'
        : '',
      learnerAdaptiveContext,
      contextTopic ? `Current learning context: ${contextTopic}.` : '',
      `Requested tutoring mode: ${mode}.`,
      customDirective,
    ]
      .filter(Boolean)
      .join(' ');

    const transcriptText = history
      .map((m: { role?: string; content?: string }) => {
        const roleLabel = m.role === 'assistant' ? 'Tutor' : 'Student';
        return `${roleLabel}: ${sanitizeString(m.content, 1000)}`;
      })
      .join('\n');

    const fullInput = transcriptText ? `${transcriptText}\nStudent: ${prompt}` : prompt;

    const interaction = await aiClient.interactions.create({
      model,
      input: fullInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The AI Tutor returned an empty response. Please try rephrasing your question.' });
      return;
    }

    res.json({ reply, model, hintFirstApplied: hintFirst && !revealFull, performanceSummary });
  } catch (err: unknown) {
    console.error('Gemini Tutor error:', err);
    const message = err instanceof Error ? err.message : 'AI Tutor request failed.';
    res.status(500).json({
      error: message.includes('API_KEY') || message.includes('403')
        ? 'Check your GEMINI_API_KEY in the Settings > Secrets panel.'
        : `AI Tutor error: ${message}`,
    });
  }
});

// ─── ADMIN CONSOLE ROUTES ───────────────────────────────────────────────────

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const usersCount = Number((db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c);
  const solvesCount = Number((db.prepare('SELECT COUNT(*) as c FROM puzzle_solves').get() as { c: number }).c);
  const lessonsCompleted = Number((db.prepare('SELECT COUNT(*) as c FROM lesson_completions').get() as { c: number }).c);
  const examsTaken = Number((db.prepare('SELECT COUNT(*) as c FROM exam_results').get() as { c: number }).c);
  const examsPassed = Number((db.prepare('SELECT COUNT(*) as c FROM exam_results WHERE passed = 1').get() as { c: number }).c);
  const totalAttempts = Number((db.prepare('SELECT COUNT(*) as c FROM puzzle_attempts').get() as { c: number }).c);
  const correctAttempts = Number(
    (db.prepare('SELECT COUNT(*) as c FROM puzzle_attempts WHERE is_correct = 1').get() as { c: number }).c,
  );

  const attemptStatsRows = db
    .prepare(
      'SELECT puzzle_id, COUNT(*) as attempts, SUM(is_correct) as successes FROM puzzle_attempts GROUP BY puzzle_id',
    )
    .all() as { puzzle_id: string; attempts: number; successes: number }[];
  const attemptStatsMap = new Map(
    attemptStatsRows.map((r) => [r.puzzle_id, { attempts: Number(r.attempts), successes: Number(r.successes || 0) }]),
  );

  const users = db
    .prepare('SELECT id, email, name, handle, role, xp, streak, learning_minutes, created_at FROM users ORDER BY created_at DESC LIMIT 100')
    .all()
    .map((u) => ({
      id: String(u.id),
      email: String(u.email),
      name: String(u.name),
      handle: String(u.handle),
      role: String(u.role),
      xp: Number(u.xp),
      streak: Number(u.streak),
      learningMinutes: Number(u.learning_minutes),
      createdAt: String(u.created_at),
    }));

  const stages = db.prepare('SELECT * FROM stages ORDER BY stage_order ASC').all().map((s) => ({
    id: String(s.id),
    order: Number(s.stage_order),
    title: String(s.title),
    subtitle: String(s.subtitle),
    description: String(s.description),
    requiredXpToUnlock: Number(s.required_xp_to_unlock),
    requiredLessonsFromPrevStage: Number(s.required_lessons_from_prev_stage),
    topics: JSON.parse(String(s.topics_json)),
    isPublished: Boolean(s.is_published),
  }));

  const lessons = db.prepare('SELECT content_json, is_published FROM lessons ORDER BY stage_order ASC').all().map((l) => ({
    ...JSON.parse(String(l.content_json)),
    isPublished: Boolean(l.is_published),
  }));

  const puzzles = db.prepare('SELECT * FROM puzzles ORDER BY stage_order ASC, code ASC').all().map((p) => {
    const id = String(p.id);
    const st = attemptStatsMap.get(id);
    const att = st ? st.attempts : 0;
    const succ = st ? st.successes : 0;
    return {
      id,
      code: String(p.code),
      topic: String(p.topic),
      subtopic: String(p.subtopic),
      stageOrder: Number(p.stage_order),
      difficulty: String(p.difficulty),
      category: String(p.category),
      canonicalCategory: canonicalizeCategory(String(p.category), id),
      challengeType: String(p.challenge_type),
      title: String(p.title),
      description: String(p.description),
      learningObjective: String(p.learning_objective),
      estimatedMinutes: Number(p.estimated_minutes || 10),
      artifact: p.artifact ? String(p.artifact) : '',
      options: p.options_json ? (JSON.parse(String(p.options_json)) as string[]) : undefined,
      inputPlaceholder: p.input_placeholder ? String(p.input_placeholder) : undefined,
      xpReward: Number(p.xp_reward),
      isCtf: Boolean(p.is_ctf),
      isDaily: Boolean(p.is_daily),
      isWeekly: Boolean(p.is_weekly),
      isTimed: Boolean(p.is_timed),
      acceptedAnswers: JSON.parse(String(p.accepted_answers_json)),
      hints: JSON.parse(String(p.hints_json)),
      solutionExplanation: String(p.solution_explanation),
      stepByStepSolution: JSON.parse(String(p.step_by_step_json || '[]')) as string[],
      relatedLessonId: p.related_lesson_id ? String(p.related_lesson_id) : undefined,
      nextPuzzleId: p.next_puzzle_id ? String(p.next_puzzle_id) : undefined,
      solveCount: Number(p.solve_count),
      attemptCount: att,
      accuracyRate: att > 0 ? Math.round((succ / att) * 100) : 100,
      isPublished: Boolean(p.is_published),
    };
  });

  const exams = db.prepare('SELECT * FROM exams ORDER BY stage_order ASC').all().map((ex) => ({
    id: String(ex.id),
    title: String(ex.title),
    description: String(ex.description),
    scopeType: String(ex.scope_type),
    stageOrder: ex.stage_order !== null ? Number(ex.stage_order) : 1,
    timeLimitMinutes: Number(ex.time_limit_minutes),
    passingScorePercent: Number(ex.passing_score_percent),
    xpReward: Number(ex.xp_reward),
    questions: JSON.parse(String(ex.questions_json)),
    isPublished: Boolean(ex.is_published),
  }));

  const announcements = db.prepare('SELECT * FROM announcements ORDER BY created_at DESC').all().map((a) => ({
    id: String(a.id),
    title: String(a.title),
    body: String(a.body),
    category: String(a.category),
    createdAt: String(a.created_at),
    isActive: Boolean(a.is_active),
  }));

  const aiCfg = db.prepare('SELECT * FROM ai_config WHERE id = ?').get('default') as Record<string, unknown>;

  res.json({
    analytics: {
      usersCount,
      solvesCount,
      lessonsCompleted,
      examsTaken,
      examPassRate: examsTaken > 0 ? Math.round((examsPassed / examsTaken) * 100) : 0,
      totalPuzzles: puzzles.length,
      publishedPuzzles: puzzles.filter((p) => p.isPublished).length,
      puzzleAttemptAccuracy: totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100,
    },
    users,
    stages,
    lessons,
    puzzles,
    exams,
    announcements,
    aiConfig: {
      model: String(aiCfg.model),
      thinkingLevel: String(aiCfg.thinking_level),
      hintFirstMode: Boolean(aiCfg.hint_first_mode),
      customSystemDirective: String(aiCfg.custom_system_directive),
    },
  });
});

app.put('/api/admin/stages/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid stage ID.' });
    return;
  }
  const title = sanitizeString(req.body?.title, 120);
  const subtitle = sanitizeString(req.body?.subtitle, 160);
  const description = sanitizeString(req.body?.description, 1000);
  const requiredXp = Math.max(0, Number(req.body?.requiredXpToUnlock || 0));
  const isPublished = req.body?.isPublished === false ? 0 : 1;

  db.prepare(
    'UPDATE stages SET title = ?, subtitle = ?, description = ?, required_xp_to_unlock = ?, is_published = ? WHERE id = ?',
  ).run(title, subtitle, description, requiredXp, isPublished, id);
  res.json({ updated: true });
});

app.post('/api/admin/lessons', requireAdmin, (req, res) => {
  const stageOrder = Math.max(1, Math.min(10, Number(req.body?.stageOrder || 1)));
  const title = sanitizeString(req.body?.title, 180);
  const summary = sanitizeString(req.body?.summary, 500);
  const difficulty = sanitizeString(req.body?.difficulty, 30) || 'Beginner';
  const xpReward = Math.max(20, Math.min(1000, Number(req.body?.xpReward || 120)));
  const introduction = sanitizeString(req.body?.introduction, 4000) || summary;
  const technicalExplanation = sanitizeString(req.body?.technicalExplanation, 6000) || summary;

  if (!title || !summary) {
    res.status(400).json({ error: 'Lesson title and summary are required.' });
    return;
  }

  const id = `les_${crypto.randomUUID().slice(0, 10)}`;
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${id.slice(-4)}`;
  const now = new Date().toISOString();

  const lessonObj = {
    id,
    stageId: `stage-${stageOrder}`,
    stageOrder,
    slug,
    title,
    summary,
    estimatedMinutes: Math.max(10, Math.min(180, Number(req.body?.estimatedMinutes || 35))),
    xpReward,
    difficulty,
    introduction,
    terminology: Array.isArray(req.body?.terminology) && req.body.terminology.length
      ? req.body.terminology
      : [{ term: title, definition: summary }],
    importance: sanitizeString(req.body?.importance, 2000) || 'Essential competency for modern defensive and offensive security engineering.',
    howItWorksInternally: sanitizeString(req.body?.howItWorksInternally, 4000) || technicalExplanation,
    technicalExplanation,
    realWorldExamples: Array.isArray(req.body?.realWorldExamples) && req.body.realWorldExamples.length
      ? req.body.realWorldExamples
      : [{ title: 'Operational Security Case', scenario: summary, impact: 'Demonstrates why rigorous validation and defense-in-depth are required.' }],
    diagramSpec: {
      type: 'flow',
      caption: `${title} Architecture Flow`,
      nodes: [
        { label: '1. Input & Telemetry', detail: 'Ingress boundary or system interface' },
        { label: '2. Core Mechanism', detail: summary },
        { label: '3. Security Control', detail: 'Verification, least privilege, and monitoring' },
      ],
    },
    practicalDemonstrations: [
      {
        title: 'Hands-On Verification Example',
        codeOrOutput: sanitizeString(req.body?.demoCode, 2000) || `# Authorized lab verification for ${title}\necho "Verify configuration and security controls"`,
        walkthrough: 'Review output carefully before applying controls in production.',
      },
    ],
    commandsAndTools: Array.isArray(req.body?.commandsAndTools) ? req.body.commandsAndTools : [],
    exercises: [
      { level: 'Beginner', title: 'Core Concept Check', prompt: `Summarize the primary security risk addressed by ${title}.`, hint: 'Re-read the introduction and terminology.', solution: summary },
      { level: 'Intermediate', title: 'Configuration Review', prompt: 'Identify one common misconfiguration related to this topic.', hint: 'Consider default permissions or unvalidated inputs.', solution: 'Enforce least privilege and explicit validation.' },
      { level: 'Advanced', title: 'Defensive Architecture', prompt: 'Design a layered control preventing bypass.', hint: 'Combine preventive and detective controls.', solution: 'Pair boundary enforcement with centralized telemetry alerting.' },
      { level: 'Expert', title: 'Edge-Case Audit', prompt: 'Analyze how race conditions or parser differentials could bypass naive fixes.', hint: 'Evaluate canonicalization and atomicity.', solution: 'Canonicalize once before validation and enforce atomic checks.' },
      { level: 'Master', title: 'Enterprise Rollout Plan', prompt: 'Outline metrics and CI gates to enforce this control organization-wide.', hint: 'Automate verification in pipelines.', solution: 'Codify policy-as-code checks and continuous compliance telemetry.' },
    ],
    commonMistakes: [
      { mistake: 'Relying on client-side or obscurity checks.', whyDangerous: 'Attackers inspect requests and binaries directly.', fix: 'Enforce controls on trusted server/kernel boundaries.' },
    ],
    interviewQuestions: [
      { question: `Explain the core security principles of ${title}.`, answer: technicalExplanation, difficulty },
    ],
    isPublished: true,
  };

  db.prepare(`
    INSERT INTO lessons (id, stage_id, stage_order, slug, title, summary, estimated_minutes, xp_reward, difficulty, content_json, is_published, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    lessonObj.stageId,
    stageOrder,
    slug,
    title,
    summary,
    lessonObj.estimatedMinutes,
    xpReward,
    difficulty,
    JSON.stringify(lessonObj),
    now,
  );

  res.status(201).json({ lesson: lessonObj });
});

app.delete('/api/admin/lessons/:id', requireAdmin, (req, res) => {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }
  db.prepare('DELETE FROM lessons WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

app.post('/api/admin/puzzles', requireAdmin, (req, res) => {
  const title = sanitizeString(req.body?.title, 160);
  const description = sanitizeString(req.body?.description, 2500);
  const acceptedAnswersRaw = Array.isArray(req.body?.acceptedAnswers)
    ? req.body.acceptedAnswers.map((a: unknown) => sanitizeString(a, 300)).filter(Boolean)
    : [sanitizeString(req.body?.acceptedAnswer, 300)].filter(Boolean);
  const solutionExplanation = sanitizeString(req.body?.solutionExplanation, 2500);

  if (!title || !description || acceptedAnswersRaw.length === 0) {
    res.status(400).json({ error: 'Title, description, and accepted answer are required.' });
    return;
  }

  const id = `puz_${crypto.randomUUID().slice(0, 10)}`;
  const code = sanitizeString(req.body?.code, 32) || `CQ-${Math.floor(100 + Math.random() * 900)}`;
  const stageOrder = Math.max(1, Math.min(10, Number(req.body?.stageOrder || 1)));
  const difficulty = sanitizeString(req.body?.difficulty, 30) || 'Intermediate';
  const category = sanitizeString(req.body?.category, 60) || 'Web Application Security';
  const challengeType = sanitizeString(req.body?.challengeType, 60) || 'Find the vulnerability';
  const defaultXp = DIFFICULTY_XP[difficulty as keyof typeof DIFFICULTY_XP] ?? 100;
  const xpReward = Math.max(25, Math.min(1000, Number(req.body?.xpReward || defaultXp)));
  const estimatedMinutes = Math.max(2, Math.min(120, Number(req.body?.estimatedMinutes || 10)));
  const isCtf = req.body?.isCtf ? 1 : 0;
  const isDaily = req.body?.isDaily ? 1 : 0;
  const isWeekly = req.body?.isWeekly ? 1 : 0;
  const isTimed = req.body?.isTimed ? 1 : 0;
  const isPublished = req.body?.isPublished === false ? 0 : 1;
  const hints = Array.isArray(req.body?.hints) && req.body.hints.length >= 3
    ? req.body.hints.slice(0, 3).map((h: unknown) => sanitizeString(h, 400) || 'Inspect the artifact.')
    : [
        sanitizeString(req.body?.hint1, 400) || 'Inspect the challenge artifact carefully.',
        sanitizeString(req.body?.hint2, 400) || 'Check encoding, syntax boundaries, or protocol rules.',
        sanitizeString(req.body?.hint3, 400) || 'Compare expected secure behavior against the artifact.',
      ];
  const options = Array.isArray(req.body?.options)
    ? req.body.options.map((o: unknown) => sanitizeString(o, 400)).filter(Boolean)
    : null;
  const stepByStepSolution = Array.isArray(req.body?.stepByStepSolution)
    ? req.body.stepByStepSolution.map((s: unknown) => sanitizeString(s, 600)).filter(Boolean)
    : [solutionExplanation || `Verified solution: ${acceptedAnswersRaw[0]}`];

  const relatedLessonId = req.body?.relatedLessonId && isValidId(req.body.relatedLessonId)
    ? String(req.body.relatedLessonId)
    : 'les-1-arch';
  const nextPuzzleId = req.body?.nextPuzzleId && isValidId(req.body.nextPuzzleId)
    ? String(req.body.nextPuzzleId)
    : null;

  db.prepare(`
    INSERT INTO puzzles (
      id, code, topic, subtopic, stage_order, difficulty, category, challenge_type,
      title, description, learning_objective, estimated_minutes, artifact, terminal_sim_json,
      options_json, input_placeholder, hints_json, accepted_answers_json, solution_explanation,
      step_by_step_json, xp_reward, is_ctf, is_daily, is_weekly, is_timed,
      related_ids_json, related_lesson_id, next_puzzle_id, solve_count, is_published, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, 0, ?, ?)
  `).run(
    id,
    code,
    category,
    sanitizeString(req.body?.subtopic, 80) || 'Custom Lab',
    stageOrder,
    difficulty,
    category,
    challengeType,
    title,
    description,
    sanitizeString(req.body?.learningObjective, 400) || 'Apply practical cybersecurity analysis.',
    estimatedMinutes,
    sanitizeString(req.body?.artifact, 4000) || null,
    options && options.length > 0 ? JSON.stringify(options) : null,
    sanitizeString(req.body?.inputPlaceholder, 120) || (isCtf ? 'CYBERQUEST{...}' : 'Enter your answer'),
    JSON.stringify(hints),
    JSON.stringify(acceptedAnswersRaw),
    solutionExplanation || `Verified solution: ${acceptedAnswersRaw[0]}`,
    JSON.stringify(stepByStepSolution),
    xpReward,
    isCtf,
    isDaily,
    isWeekly,
    isTimed,
    relatedLessonId,
    nextPuzzleId,
    isPublished,
    new Date().toISOString(),
  );

  res.status(201).json({ id, code });
});

app.put('/api/admin/puzzles/:id', requireAdmin, (req, res) => {
  const puzzleId = req.params.id;
  if (!isValidId(puzzleId)) {
    res.status(400).json({ error: 'Invalid puzzle ID.' });
    return;
  }
  const existing = db.prepare('SELECT * FROM puzzles WHERE id = ?').get(puzzleId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Puzzle not found.' });
    return;
  }

  const title = sanitizeString(req.body?.title, 160) || String(existing.title);
  const description = sanitizeString(req.body?.description, 2500) || String(existing.description);
  const learningObjective = sanitizeString(req.body?.learningObjective, 400) || String(existing.learning_objective);
  const category = sanitizeString(req.body?.category, 60) || String(existing.category);
  const difficulty = sanitizeString(req.body?.difficulty, 30) || String(existing.difficulty);
  const challengeType = sanitizeString(req.body?.challengeType, 60) || String(existing.challenge_type);
  const stageOrder = Math.max(1, Math.min(10, Number(req.body?.stageOrder ?? existing.stage_order)));
  const estimatedMinutes = Math.max(2, Math.min(120, Number(req.body?.estimatedMinutes ?? existing.estimated_minutes ?? 10)));
  const xpReward = Math.max(25, Math.min(1000, Number(req.body?.xpReward ?? existing.xp_reward)));
  const artifact = req.body?.artifact !== undefined ? (sanitizeString(req.body.artifact, 4000) || null) : (existing.artifact as string | null);
  const solutionExplanation = sanitizeString(req.body?.solutionExplanation, 2500) || String(existing.solution_explanation);
  const isPublished = req.body?.isPublished !== undefined ? (req.body.isPublished ? 1 : 0) : Number(existing.is_published);
  const isCtf = req.body?.isCtf !== undefined ? (req.body.isCtf ? 1 : 0) : Number(existing.is_ctf);
  const isDaily = req.body?.isDaily !== undefined ? (req.body.isDaily ? 1 : 0) : Number(existing.is_daily);
  const isWeekly = req.body?.isWeekly !== undefined ? (req.body.isWeekly ? 1 : 0) : Number(existing.is_weekly || 0);
  const isTimed = req.body?.isTimed !== undefined ? (req.body.isTimed ? 1 : 0) : Number(existing.is_timed || 0);

  const hints = Array.isArray(req.body?.hints) && req.body.hints.length >= 3
    ? JSON.stringify(req.body.hints.slice(0, 3).map((h: unknown) => sanitizeString(h, 400) || 'Review artifact.'))
    : String(existing.hints_json);

  const acceptedAnswers = Array.isArray(req.body?.acceptedAnswers) && req.body.acceptedAnswers.length > 0
    ? JSON.stringify(req.body.acceptedAnswers.map((a: unknown) => sanitizeString(a, 300)).filter(Boolean))
    : String(existing.accepted_answers_json);

  const stepByStep = Array.isArray(req.body?.stepByStepSolution)
    ? JSON.stringify(req.body.stepByStepSolution.map((s: unknown) => sanitizeString(s, 600)).filter(Boolean))
    : String(existing.step_by_step_json || '[]');

  const relatedLessonId = req.body?.relatedLessonId && isValidId(req.body.relatedLessonId)
    ? String(req.body.relatedLessonId)
    : (existing.related_lesson_id as string | null);

  const nextPuzzleId = req.body?.nextPuzzleId !== undefined
    ? (req.body.nextPuzzleId && isValidId(req.body.nextPuzzleId) ? String(req.body.nextPuzzleId) : null)
    : (existing.next_puzzle_id as string | null);

  db.prepare(`
    UPDATE puzzles
    SET title = ?, description = ?, learning_objective = ?, category = ?, topic = ?, difficulty = ?,
        challenge_type = ?, stage_order = ?, estimated_minutes = ?, xp_reward = ?, artifact = ?,
        hints_json = ?, accepted_answers_json = ?, solution_explanation = ?, step_by_step_json = ?,
        related_lesson_id = ?, next_puzzle_id = ?, is_ctf = ?, is_daily = ?, is_weekly = ?, is_timed = ?,
        is_published = ?, updated_at = ?
    WHERE id = ?
  `).run(
    title,
    description,
    learningObjective,
    category,
    category,
    difficulty,
    challengeType,
    stageOrder,
    estimatedMinutes,
    xpReward,
    artifact,
    hints,
    acceptedAnswers,
    solutionExplanation,
    stepByStep,
    relatedLessonId,
    nextPuzzleId,
    isCtf,
    isDaily,
    isWeekly,
    isTimed,
    isPublished,
    new Date().toISOString(),
    puzzleId,
  );

  res.json({ updated: true, id: puzzleId });
});

app.get('/api/admin/puzzles/export', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM puzzles ORDER BY stage_order ASC, code ASC').all().map((p) => ({
    id: String(p.id),
    code: String(p.code),
    topic: String(p.topic),
    subtopic: String(p.subtopic),
    stageOrder: Number(p.stage_order),
    difficulty: String(p.difficulty),
    category: String(p.category),
    challengeType: String(p.challenge_type),
    title: String(p.title),
    description: String(p.description),
    learningObjective: String(p.learning_objective),
    estimatedMinutes: Number(p.estimated_minutes || 10),
    artifact: p.artifact ? String(p.artifact) : undefined,
    options: p.options_json ? JSON.parse(String(p.options_json)) : undefined,
    inputPlaceholder: p.input_placeholder ? String(p.input_placeholder) : undefined,
    hints: JSON.parse(String(p.hints_json)),
    acceptedAnswers: JSON.parse(String(p.accepted_answers_json)),
    solutionExplanation: String(p.solution_explanation),
    stepByStepSolution: JSON.parse(String(p.step_by_step_json || '[]')),
    xpReward: Number(p.xp_reward),
    isCtf: Boolean(p.is_ctf),
    isDaily: Boolean(p.is_daily),
    isWeekly: Boolean(p.is_weekly),
    isTimed: Boolean(p.is_timed),
    relatedLessonId: p.related_lesson_id ? String(p.related_lesson_id) : undefined,
    nextPuzzleId: p.next_puzzle_id ? String(p.next_puzzle_id) : undefined,
    isPublished: Boolean(p.is_published),
  }));
  res.json({ exportedAt: new Date().toISOString(), count: rows.length, puzzles: rows });
});

app.post('/api/admin/puzzles/import', requireAdmin, (req, res) => {
  const items = Array.isArray(req.body?.puzzles) ? req.body.puzzles : Array.isArray(req.body) ? req.body : null;
  if (!items || items.length === 0 || items.length > 200) {
    res.status(400).json({ error: 'Provide a JSON array of 1 to 200 puzzle objects.' });
    return;
  }

  let importedCount = 0;
  let updatedCount = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  const upsertStmt = db.prepare(`
    INSERT INTO puzzles (
      id, code, topic, subtopic, stage_order, difficulty, category, challenge_type,
      title, description, learning_objective, estimated_minutes, artifact, terminal_sim_json,
      options_json, input_placeholder, hints_json, accepted_answers_json, solution_explanation,
      step_by_step_json, xp_reward, is_ctf, is_daily, is_weekly, is_timed,
      related_ids_json, related_lesson_id, next_puzzle_id, solve_count, is_published, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, 0, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      learning_objective = excluded.learning_objective,
      difficulty = excluded.difficulty,
      category = excluded.category,
      challenge_type = excluded.challenge_type,
      estimated_minutes = excluded.estimated_minutes,
      artifact = excluded.artifact,
      options_json = excluded.options_json,
      hints_json = excluded.hints_json,
      accepted_answers_json = excluded.accepted_answers_json,
      solution_explanation = excluded.solution_explanation,
      step_by_step_json = excluded.step_by_step_json,
      xp_reward = excluded.xp_reward,
      related_lesson_id = excluded.related_lesson_id,
      next_puzzle_id = excluded.next_puzzle_id,
      is_published = excluded.is_published,
      updated_at = excluded.updated_at
  `);

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') {
      skipped += 1;
      continue;
    }
    const r = raw as Record<string, unknown>;
    const title = sanitizeString(r.title, 160);
    const description = sanitizeString(r.description, 2500);
    const answers = Array.isArray(r.acceptedAnswers)
      ? r.acceptedAnswers.map((a) => sanitizeString(a, 300)).filter(Boolean)
      : [];
    const hints = Array.isArray(r.hints) ? r.hints.slice(0, 3).map((h) => sanitizeString(h, 400)).filter(Boolean) : [];
    if (!title || !description || answers.length === 0 || hints.length < 3) {
      skipped += 1;
      continue;
    }

    const id = r.id && isValidId(String(r.id)) ? String(r.id) : `puz_${crypto.randomUUID().slice(0, 10)}`;
    const code = sanitizeString(r.code, 32) || `CQ-IMP-${Math.floor(100 + Math.random() * 900)}`;
    const exists = Boolean(db.prepare('SELECT id FROM puzzles WHERE id = ?').get(id));
    const difficulty = sanitizeString(r.difficulty, 30) || 'Intermediate';
    const category = sanitizeString(r.category, 60) || 'Computer Fundamentals';
    const defaultXp = DIFFICULTY_XP[difficulty as keyof typeof DIFFICULTY_XP] ?? 100;
    const options = Array.isArray(r.options) ? r.options.map((o) => sanitizeString(o, 400)).filter(Boolean) : null;
    const steps = Array.isArray(r.stepByStepSolution)
      ? r.stepByStepSolution.map((s) => sanitizeString(s, 600)).filter(Boolean)
      : [sanitizeString(r.solutionExplanation, 2500) || `Solution: ${answers[0]}`];

    try {
      upsertStmt.run(
        id,
        code,
        sanitizeString(r.topic, 80) || category,
        sanitizeString(r.subtopic, 80) || 'Imported Module',
        Math.max(1, Math.min(10, Number(r.stageOrder || 1))),
        difficulty,
        category,
        sanitizeString(r.challengeType, 60) || 'Multiple choice',
        title,
        description,
        sanitizeString(r.learningObjective, 400) || 'Analyze security scenario.',
        Math.max(2, Math.min(120, Number(r.estimatedMinutes || 10))),
        r.artifact ? sanitizeString(r.artifact, 4000) : null,
        options && options.length > 0 ? JSON.stringify(options) : null,
        sanitizeString(r.inputPlaceholder, 120) || 'Enter your answer',
        JSON.stringify(hints),
        JSON.stringify(answers),
        sanitizeString(r.solutionExplanation, 2500) || `Verified solution: ${answers[0]}`,
        JSON.stringify(steps),
        Math.max(25, Math.min(1000, Number(r.xpReward || defaultXp))),
        r.isCtf ? 1 : 0,
        r.isDaily ? 1 : 0,
        r.isWeekly ? 1 : 0,
        r.isTimed ? 1 : 0,
        r.relatedLessonId && isValidId(String(r.relatedLessonId)) ? String(r.relatedLessonId) : 'les-1-arch',
        r.nextPuzzleId && isValidId(String(r.nextPuzzleId)) ? String(r.nextPuzzleId) : null,
        r.isPublished === false ? 0 : 1,
        now,
      );
      if (exists) updatedCount += 1;
      else importedCount += 1;
    } catch {
      skipped += 1;
    }
  }

  res.json({ importedCount, updatedCount, skipped });
});

app.delete('/api/admin/puzzles/:id', requireAdmin, (req, res) => {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ error: 'Invalid puzzle ID.' });
    return;
  }
  db.prepare('DELETE FROM puzzles WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

app.post('/api/admin/exams/:id/questions', requireAdmin, (req, res) => {
  const examId = req.params.id;
  if (!isValidId(examId)) {
    res.status(400).json({ error: 'Invalid exam ID.' });
    return;
  }
  const exam = db.prepare('SELECT questions_json FROM exams WHERE id = ?').get(examId) as
    | { questions_json: string }
    | undefined;
  if (!exam) {
    res.status(404).json({ error: 'Exam not found.' });
    return;
  }

  const prompt = sanitizeString(req.body?.prompt, 600);
  const options = Array.isArray(req.body?.options) ? req.body.options.map((o: unknown) => sanitizeString(o, 250)).filter(Boolean) : [];
  const correctIndex = Number(req.body?.correctIndex ?? 0);
  const explanation = sanitizeString(req.body?.explanation, 1000);

  if (!prompt || options.length < 2 || correctIndex < 0 || correctIndex >= options.length) {
    res.status(400).json({ error: 'Valid question prompt, at least 2 options, and valid correct index are required.' });
    return;
  }

  const existingQuestions = JSON.parse(exam.questions_json) as unknown[];
  const newQ = {
    id: `q_${crypto.randomUUID().slice(0, 8)}`,
    prompt,
    options,
    correctIndex,
    difficulty: sanitizeString(req.body?.difficulty, 30) || 'Intermediate',
    topicTag: sanitizeString(req.body?.topicTag, 80) || 'Cybersecurity',
    explanation: explanation || 'Review the corresponding CyberQuest lesson module.',
  };
  existingQuestions.push(newQ);
  db.prepare('UPDATE exams SET questions_json = ? WHERE id = ?').run(JSON.stringify(existingQuestions), examId);
  res.status(201).json({ question: newQ });
});

app.put('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const targetId = req.params.id;
  if (!isValidId(targetId)) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  const xp = req.body?.xp !== undefined ? Math.max(0, Number(req.body.xp)) : undefined;
  const role = req.body?.role === 'admin' || req.body?.role === 'student' ? req.body.role : undefined;

  if (xp !== undefined) {
    db.prepare('UPDATE users SET xp = ? WHERE id = ?').run(xp, targetId);
  }
  if (role !== undefined && targetId !== req.authUser!.id) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
  }
  res.json({ updated: true });
});

app.post('/api/admin/announcements', requireAdmin, (req, res) => {
  const title = sanitizeString(req.body?.title, 140);
  const body = sanitizeString(req.body?.body, 1000);
  const category = ['Curriculum', 'Competition', 'Platform'].includes(req.body?.category)
    ? req.body.category
    : 'Platform';

  if (!title || !body) {
    res.status(400).json({ error: 'Announcement title and body are required.' });
    return;
  }

  const id = `ann_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  db.prepare('INSERT INTO announcements (id, title, body, category, created_at, is_active) VALUES (?, ?, ?, ?, ?, 1)').run(
    id,
    title,
    body,
    category,
    now,
  );
  res.status(201).json({ id, title, body, category, createdAt: now, isActive: true });
});

app.delete('/api/admin/announcements/:id', requireAdmin, (req, res) => {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ error: 'Invalid announcement ID.' });
    return;
  }
  db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

app.put('/api/admin/ai-config', requireAdmin, (req, res) => {
  const allowedModels = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
  const model = allowedModels.includes(req.body?.model) ? req.body.model : 'gemini-4-hydrogen';
  const thinkingLevel = ['low', 'medium', 'high'].includes(req.body?.thinkingLevel) ? req.body.thinkingLevel : 'medium';
  const hintFirstMode = req.body?.hintFirstMode === false ? 0 : 1;
  const customDirective = sanitizeString(req.body?.customSystemDirective, 1000);

  db.prepare(
    'UPDATE ai_config SET model = ?, thinking_level = ?, hint_first_mode = ?, custom_system_directive = ? WHERE id = ?',
  ).run(model, thinkingLevel, hintFirstMode, customDirective, 'default');

  res.json({ updated: true, model, thinkingLevel, hintFirstMode: Boolean(hintFirstMode), customSystemDirective: customDirective });
});

// ─── START SERVER WITH VITE DEV MIDDLEWARE OR STATIC DIST ───────────────────

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // SPA fallback in dev if Vite didn't handle
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) return next();
      try {
        const htmlPath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(htmlPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CyberQuest server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
