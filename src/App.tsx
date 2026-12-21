
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ShellLayout } from './components/ShellLayout';
import { apiRequest, getAuthToken, setAuthToken } from './lib/api';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPages } from './pages/AuthPages';
import {
  AchievementsPage,
  LeaderboardPage,
  ProfilePage,
} from './pages/CommunityAndProfilePages';
import { ExamCentrePage } from './pages/ExamCentrePage';
import { KnowledgeLibrary } from './pages/KnowledgeLibrary';
import { LandingPage } from './pages/LandingPage';
import { PracticalLabsPage } from './pages/PracticalLabsPage';
import { PuzzleArenaPage } from './pages/PuzzleArenaPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { TopicDetailPage } from './pages/TopicDetailPage';
import type {
  AchievementBadge,
  AnnouncementItem,
  AppPage,
  ExamDefinition,
  ExamResultRecord,
  LessonTopic,
  PuzzleAttemptRecord,
  PuzzleCategorySummary,
  PuzzleChallenge,
  StageDefinition,
  UserProfile,
} from './types/cyberquest';

const PAGE_LABELS: Record<AppPage, string> = {
  landing: 'Home',
  login: 'Sign In',
  register: 'Register',
  'admin-login': 'Admin Login',
  dashboard: 'Dashboard',
  roadmap: 'Learning Roadmap',
  library: 'Knowledge Library',
  topic: 'Topic Module',
  puzzles: 'Puzzle Arena',
  labs: 'Practical Labs',
  ctf: 'CTF Arena',
  exams: 'Examination Centre',
  leaderboard: 'Leaderboard',
  achievements: 'Achievements & Certificates',
  profile: 'Profile & Notes',
  admin: 'Admin Console',
};

const VALID_APP_PAGES = new Set<AppPage>([
  'landing', 'login', 'register', 'admin-login', 'dashboard', 'roadmap',
  'library', 'topic', 'puzzles', 'labs', 'ctf', 'exams',
  'leaderboard', 'achievements', 'profile', 'admin',
]);

function readSavedPage(): AppPage {
  try {
    const saved = window.sessionStorage.getItem('cyberquest_current_page');
    return saved && VALID_APP_PAGES.has(saved as AppPage)
      ? (saved as AppPage)
      : 'landing';
  } catch {
    return 'landing';
  }
}

function readSavedId(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>(readSavedPage);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [stages, setStages] = useState<StageDefinition[]>([]);
  const [lessons, setLessons] = useState<LessonTopic[]>([]);
  const [badges, setBadges] = useState<AchievementBadge[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [stats, setStats] = useState({
    totalStages: 10,
    totalLessons: 0,
    totalPuzzles: 0,
    totalExams: 0,
  });
  const [puzzles, setPuzzles] = useState<PuzzleChallenge[]>([]);
  const [puzzleCategories, setPuzzleCategories] = useState<PuzzleCategorySummary[]>([]);
  const [puzzleAttempts, setPuzzleAttempts] = useState<PuzzleAttemptRecord[]>([]);
  const [exams, setExams] = useState<ExamDefinition[]>([]);
  const [examResults, setExamResults] = useState<ExamResultRecord[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(() => readSavedId('cyberquest_selected_lesson'));
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string | null>(() => readSavedId('cyberquest_selected_puzzle'));
  const [loadingInitial, setLoadingInitial] = useState(true);

  const loadPlatformData = useCallback(async () => {
    try {
      const [curRes, puzRes, exRes] = await Promise.all([
        apiRequest<{
          stages: StageDefinition[];
          lessons: LessonTopic[];
          badges: AchievementBadge[];
          announcements: AnnouncementItem[];
          stats: {
            totalStages: number;
            totalLessons: number;
            totalPuzzles: number;
            totalExams: number;
          };
        }>('/api/curriculum'),

        apiRequest<{
          puzzles: PuzzleChallenge[];
          categories: PuzzleCategorySummary[];
          attempts: PuzzleAttemptRecord[];
        }>('/api/puzzles'),

        apiRequest<{
          exams: ExamDefinition[];
          results: ExamResultRecord[];
        }>('/api/exams'),
      ]);

      setStages(Array.isArray(curRes?.stages) ? curRes.stages : []);
      setLessons(Array.isArray(curRes?.lessons) ? curRes.lessons : []);
      setBadges(Array.isArray(curRes?.badges) ? curRes.badges : []);

      setAnnouncements(
        Array.isArray(curRes?.announcements) ? curRes.announcements : [],
      );

      setStats(
        curRes?.stats && typeof curRes.stats === 'object'
          ? {
              totalStages: 10,
              totalLessons: 0,
              totalPuzzles: 0,
              totalExams: 0,
              ...curRes.stats,
            }
          : {
              totalStages: 10,
              totalLessons: 0,
              totalPuzzles: 0,
              totalExams: 0,
            },
      );

      setPuzzles(Array.isArray(puzRes?.puzzles) ? puzRes.puzzles : []);

      setPuzzleCategories(
        Array.isArray(puzRes?.categories) ? puzRes.categories : [],
      );

      setPuzzleAttempts(
        Array.isArray(puzRes?.attempts) ? puzRes.attempts : [],
      );

      setExams(Array.isArray(exRes?.exams) ? exRes.exams : []);
      setExamResults(Array.isArray(exRes?.results) ? exRes.results : []);
    } catch (err) {
      console.error('Failed loading platform data:', err);
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  // Keep the current screen across a browser refresh in this tab.
  useEffect(() => {
    try {
      window.sessionStorage.setItem('cyberquest_current_page', currentPage);
      if (selectedLessonId) window.sessionStorage.setItem('cyberquest_selected_lesson', selectedLessonId);
      else window.sessionStorage.removeItem('cyberquest_selected_lesson');
      if (selectedPuzzleId) window.sessionStorage.setItem('cyberquest_selected_puzzle', selectedPuzzleId);
      else window.sessionStorage.removeItem('cyberquest_selected_puzzle');
    } catch {
      // The app still works normally if browser storage is unavailable.
    }
  }, [currentPage, selectedLessonId, selectedPuzzleId]);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const token = getAuthToken();

      if (token) {
        try {
          const result = await apiRequest<{ user: UserProfile }>('/api/auth/me');
          if (!cancelled) setUser(result.user);
        } catch {
          // Expired or invalid sessions are cleared and the visitor stays logged out.
          setAuthToken(null);
        }
      }

      if (!cancelled) await loadPlatformData();
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [loadPlatformData]);

  function navigate(page: AppPage) {
    if (page === 'puzzles' || page === 'ctf') {
      setSelectedPuzzleId(null);
    }

    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }

  function handleAuthenticated(token: string, authedUser: UserProfile) {
    setAuthToken(token);
    setUser(authedUser);
    loadPlatformData();

    navigate(authedUser.role === 'admin' ? 'admin' : 'dashboard');
  }

  // Protect the separate Admin Login page from student accounts.
  function handleAuthSuccess(token: string, authedUser: UserProfile) {
    if (currentPage === 'admin-login' && authedUser.role !== 'admin') {
      window.alert(
        'Access denied. This login page is only for administrator accounts.',
      );
      return;
    }

    handleAuthenticated(token, authedUser);
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setExamResults([]);
    setPuzzleAttempts([]);
    loadPlatformData();
    navigate('landing');
  }

  function handleOpenLesson(lessonId: string) {
    setSelectedLessonId(lessonId);
    navigate('topic');
  }

  function handleOpenPuzzle(puzzleId: string) {
    const target = puzzles.find((p) => p.id === puzzleId);

    setSelectedPuzzleId(puzzleId);
    setCurrentPage(target?.isCtf ? 'ctf' : 'puzzles');

    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }


  const activeLesson =
    lessons.find((l) => l.id === selectedLessonId) || lessons[0] || null;

  return (
    <MotionConfig reducedMotion="user">
      <ShellLayout
        currentPage={currentPage}
        onNavigate={navigate}
        user={user}
        onLogout={handleLogout}
        breadcrumb={
          currentPage === 'topic' && activeLesson
            ? activeLesson.title
            : PAGE_LABELS[currentPage]
        }
      >
        {loadingInitial &&
        currentPage !== 'landing' &&
        currentPage !== 'login' &&
        currentPage !== 'register' &&
        currentPage !== 'admin-login' ? (
          <div className="p-8 rounded-2xl cq-surface text-sm text-[#9AA9BE]">
            Loading CyberQuest training environment...
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={
                currentPage === 'topic'
                  ? `topic-${activeLesson?.id}`
                  : currentPage
              }
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{
                duration: 0.2,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {/* Landing Page */}
              {currentPage === 'landing' && (
                <LandingPage
                  stages={stages}
                  stats={stats}
                  onNavigate={navigate}
                  isAuthenticated={Boolean(user)}
                />
              )}

              {/* Student Login, Registration and Admin Login */}
              {(currentPage === 'login' ||
                currentPage === 'register' ||
                currentPage === 'admin-login') && (
                <AuthPages
                  mode={currentPage}
                  onNavigate={navigate}
                  onAuthenticated={handleAuthSuccess}
                />
              )}

              {currentPage === 'dashboard' && (
                <StudentDashboard
                  user={user}
                  stages={stages}
                  lessons={lessons}
                  puzzles={puzzles}
                  badges={badges}
                  announcements={announcements}
                  onNavigate={navigate}
                  onOpenLesson={handleOpenLesson}
                  onOpenPuzzle={handleOpenPuzzle}
                />
              )}

              {currentPage === 'roadmap' && (
                <RoadmapPage
                  stages={stages}
                  lessons={lessons}
                  user={user}
                  onOpenLesson={handleOpenLesson}
                  onNavigate={navigate}
                />
              )}

              {currentPage === 'library' && (
                <KnowledgeLibrary
                  stages={stages}
                  lessons={lessons}
                  user={user}
                  onOpenLesson={handleOpenLesson}
                />
              )}

              {currentPage === 'topic' && activeLesson && (
                <TopicDetailPage
                  lesson={activeLesson}
                  user={user}
                  onBack={() => navigate('library')}
                  onUserUpdated={setUser}
                  onNavigate={navigate}
                />
              )}

              {(currentPage === 'puzzles' || currentPage === 'ctf') && (
                <PuzzleArenaPage
                  mode={currentPage}
                  puzzles={puzzles}
                  categories={puzzleCategories}
                  attempts={puzzleAttempts}
                  selectedPuzzleId={selectedPuzzleId}
                  onSelectPuzzle={setSelectedPuzzleId}
                  user={user}
                  onUserUpdated={(u) => {
                    setUser(u);
                    loadPlatformData();
                  }}
                  onNavigate={navigate}
                  onOpenLesson={handleOpenLesson}
                />
              )}

              {currentPage === 'labs' && (
                <PracticalLabsPage
                  user={user}
                  onUserUpdated={setUser}
                  onNavigate={navigate}
                />
              )}


              {currentPage === 'exams' && (
                <ExamCentrePage
                  exams={exams}
                  results={examResults}
                  user={user}
                  onUserUpdated={setUser}
                  onExamRecorded={(rec) =>
                    setExamResults((prev) => [rec, ...prev])
                  }
                  onNavigate={navigate}
                />
              )}

              {currentPage === 'leaderboard' && (
                <LeaderboardPage currentUser={user} />
              )}

              {currentPage === 'achievements' && (
                <AchievementsPage
                  user={user}
                  badges={badges}
                  examResults={examResults}
                  onNavigate={navigate}
                />
              )}

              {currentPage === 'profile' && (
                <ProfilePage
                  user={user}
                  examResults={examResults}
                  onNavigate={navigate}
                />
              )}

              {/* Admin Dashboard: administrator accounts only */}
              {currentPage === 'admin' && user?.role === 'admin' && (
                <AdminDashboardPage
                  user={user}
                  onDataChanged={loadPlatformData}
                />
              )}

              {/* Prevent non-admin users from viewing Admin Dashboard */}
              {currentPage === 'admin' && user?.role !== 'admin' && (
                <div className="p-8 rounded-2xl cq-surface">
                  <h2 className="text-xl font-bold mb-3">
                    Admin Access Required
                  </h2>

                  <p className="text-sm text-[#9AA9BE] mb-5">
                    You must sign in with an administrator account to access
                    this area.
                  </p>

                  <button
                    onClick={() => navigate('admin-login')}
                    className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors"
                  >
                    Go to Admin Login
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </ShellLayout>
    </MotionConfig>
  );
}
