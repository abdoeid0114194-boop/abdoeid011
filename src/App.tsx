/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from './lib/api';
import { AuthGate } from './components/AuthGate';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { CurriculumView } from './components/CurriculumView';
import { StudyGoalsView } from './components/StudyGoalsView';
import { SmartTutorView } from './components/SmartTutorView';
import { StudyCoachView } from './components/StudyCoachView';
import { MemoryGamesView } from './components/MemoryGamesView';
import { MindMapView } from './components/MindMapView';
import { LiveClassroomView } from './components/LiveClassroomView';
import { DocumentCenterView } from './components/DocumentCenterView';
import { ExamCenterView } from './components/ExamCenterView';
import { RevisionPlannerView } from './components/RevisionPlannerView';
import { AdminCenterView } from './components/AdminCenterView';
import { SettingsView } from './components/SettingsView';
import type {
  AppLanguage,
  DocumentRecord,
  EngineHealth,
  GradeInfo,
  LessonSummary,
  NavSection,
  RevisionCard,
  StudyPlanItem,
  SubjectInfo,
  ThemeMode,
  UserSession,
} from './types';

export default function App() {
  const [lang, setLang] = useState<AppLanguage>('ar');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [user, setUser] = useState<UserSession | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>('les_chem_eq');
  const [selectedDocForAction, setSelectedDocForAction] = useState<string | null>(null);
  const [tutorLessonId, setTutorLessonId] = useState<string | null>(null);
  const [tutorDocId, setTutorDocId] = useState<string | null>(null);

  const [grades, setGrades] = useState<GradeInfo[]>([]);
  const [subjects, setSubjects] = useState<SubjectInfo[]>([]);
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [cards, setCards] = useState<RevisionCard[]>([]);
  const [plans, setPlans] = useState<StudyPlanItem[]>([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; body: string; isRead: boolean; createdAt: string }>
  >([]);
  const [progress, setProgress] = useState<{
    totalLessons: number;
    completedLessons: number;
    mindMapsCount: number;
    docsCount: number;
    examsTaken: number;
    avgExamScore: number;
    weakTopics?: Array<{ topic: string; count: number }>;
  } | null>(null);
  const [health, setHealth] = useState<EngineHealth | null>(null);

  // Sync RTL/LTR & Light/Dark mode on <html>
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Support ?autostart=1 for deterministic demo verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !user) {
      setBootstrapping(true);
      apiFetch<{ token: string; user: UserSession }>('/auth/demo-login', { method: 'POST' })
        .then((res) => {
          setAuthToken(res.token);
          setUser(res.user);
        })
        .catch(() => {})
        .finally(() => setBootstrapping(false));
    }
  }, []);

  async function loadWorkspaceData() {
    const [curr, docs, rev, pln, prog, notifs, eng] = await Promise.all([
      apiFetch<{ grades: GradeInfo[]; subjects: SubjectInfo[]; lessons: LessonSummary[] }>('/curriculum'),
      apiFetch<{ documents: DocumentRecord[] }>('/documents'),
      apiFetch<{ cards: RevisionCard[] }>('/revision'),
      apiFetch<{ plans: StudyPlanItem[] }>('/study-plans'),
      apiFetch<typeof progress>('/student/progress'),
      apiFetch<{ notifications: typeof notifications }>('/notifications'),
      apiFetch<EngineHealth>('/health'),
    ]);
    setGrades(curr.grades);
    setSubjects(curr.subjects);
    setLessons(curr.lessons);
    setDocuments(docs.documents);
    setCards(rev.cards);
    setPlans(pln.plans);
    setProgress(prog);
    setNotifications(notifs.notifications);
    setHealth(eng);
  }

  useEffect(() => {
    if (!user) return;
    loadWorkspaceData().catch(() => {});
  }, [user]);

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setActiveSection('home');
  }

  async function handleTogglePlanItem(planId: string, completed: boolean) {
    try {
      await apiFetch(`/study-plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed }),
      });
      setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, completed } : p)));
    } catch {
      // ignore
    }
  }

  async function handleMarkNotificationRead(id: string) {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  }

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        NEXUS STUDY AI...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        lang={lang}
        theme={theme}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
        onAuthenticated={setUser}
      />
    );
  }

  return (
    <AppShell
      lang={lang}
      theme={theme}
      user={user}
      activeSection={activeSection}
      notifications={notifications}
      onNavigate={(section) => {
        if (section === 'tutor') {
          setTutorLessonId(null);
          setTutorDocId(null);
        }
        setActiveSection(section);
      }}
      onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
      onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
      onMarkNotificationRead={handleMarkNotificationRead}
      onLogout={handleLogout}
    >
      <ErrorBoundary key={activeSection} onResetHome={() => setActiveSection('home')}>
      {activeSection === 'home' && (
        <HomeDashboard
          lang={lang}
          user={user}
          subjects={subjects}
          lessons={lessons}
          plans={plans}
          progress={progress}
          health={health}
          onNavigate={setActiveSection}
          onOpenLesson={(lessonId) => {
            setSelectedLessonId(lessonId);
            setActiveSection('curriculum');
          }}
          onTogglePlanItem={handleTogglePlanItem}
        />
      )}

      {activeSection === 'curriculum' && (
        <CurriculumView
          lang={lang}
          grades={grades}
          subjects={subjects}
          lessons={lessons}
          initialGradeId={user.gradeId}
          selectedLessonId={selectedLessonId}
          onSelectLesson={setSelectedLessonId}
          onLessonCompletionChange={(lessonId, completed) => {
            setLessons((prev) => prev.map((l) => (l.id === lessonId ? { ...l, completed } : l)));
          }}
          onLaunchTutor={(lessonId) => {
            setSelectedLessonId(lessonId);
            setTutorLessonId(lessonId);
            setTutorDocId(null);
            setSelectedDocForAction(null);
            setActiveSection('tutor');
          }}
          onLaunchMindMap={(lessonId) => {
            setSelectedLessonId(lessonId);
            setSelectedDocForAction(null);
            setActiveSection('mindmap');
          }}
          onLaunchClassroom={(lessonId) => {
            setSelectedLessonId(lessonId);
            setActiveSection('classroom');
          }}
          onLaunchExam={(lessonId) => {
            setSelectedLessonId(lessonId);
            setSelectedDocForAction(null);
            setActiveSection('exams');
          }}
          onLaunchGoals={(lessonId) => {
            setSelectedLessonId(lessonId);
            setActiveSection('goals');
          }}
        />
      )}

      {activeSection === 'goals' && (
        <StudyGoalsView
          lang={lang}
          gradeId={user.gradeId}
          gradeName={user.gradeName}
          subjects={subjects}
          lessons={lessons}
          initialLessonId={selectedLessonId}
          onLaunchTutor={(lessonId) => {
            setSelectedLessonId(lessonId);
            setTutorLessonId(lessonId);
            setTutorDocId(null);
            setSelectedDocForAction(null);
            setActiveSection('tutor');
          }}
          onLaunchGames={() => setActiveSection('games')}
        />
      )}

      {activeSection === 'tutor' && (
        <SmartTutorView
          lang={lang}
          lessons={lessons}
          documents={documents}
          initialLessonId={tutorLessonId}
          initialDocumentId={tutorDocId}
          onOpenCoach={() => setActiveSection('coach')}
          onOpenGoals={() => setActiveSection('goals')}
        />
      )}

      {activeSection === 'coach' && (
        <StudyCoachView
          lang={lang}
          subjects={subjects}
          onPlansCreated={(newPlans) => setPlans((prev) => [...newPlans, ...prev])}
          onNavigateGames={() => setActiveSection('games')}
          onNavigateTutor={() => setActiveSection('tutor')}
        />
      )}

      {activeSection === 'games' && (
        <MemoryGamesView lang={lang} subjects={subjects} lessons={lessons} />
      )}

      {activeSection === 'mindmap' && (
        <MindMapView
          lang={lang}
          lessons={lessons}
          documents={documents}
          initialLessonId={selectedLessonId}
          initialDocId={selectedDocForAction}
        />
      )}

      {activeSection === 'classroom' && (
        <LiveClassroomView lang={lang} lessons={lessons} initialLessonId={selectedLessonId} />
      )}

      {activeSection === 'documents' && (
        <DocumentCenterView
          lang={lang}
          documents={documents}
          onDocumentsChange={setDocuments}
          onGenerateMindMapFromDoc={(docId) => {
            setSelectedDocForAction(docId);
            setSelectedLessonId(null);
            setActiveSection('mindmap');
          }}
          onGenerateExamFromDoc={(docId) => {
            setSelectedDocForAction(docId);
            setSelectedLessonId(null);
            setActiveSection('exams');
          }}
          onExplainDocumentWithTutor={(docId) => {
            setSelectedDocForAction(docId);
            setTutorDocId(docId);
            setTutorLessonId(null);
            setSelectedLessonId(null);
            setActiveSection('tutor');
          }}
        />
      )}

      {activeSection === 'exams' && (
        <ExamCenterView
          lang={lang}
          lessons={lessons}
          documents={documents}
          initialLessonId={selectedLessonId}
          initialDocId={selectedDocForAction}
        />
      )}

      {activeSection === 'revision' && (
        <RevisionPlannerView
          lang={lang}
          lessons={lessons}
          cards={cards}
          plans={plans}
          progress={progress}
          onCardsChange={setCards}
          onPlansChange={setPlans}
        />
      )}

      {activeSection === 'admin' && (
        <AdminCenterView
          lang={lang}
          user={user}
          grades={grades}
          subjects={subjects}
          lessons={lessons}
          onUserUpdated={setUser}
          onLessonAdded={() => loadWorkspaceData().catch(() => {})}
        />
      )}

      {activeSection === 'settings' && (
        <SettingsView
          lang={lang}
          theme={theme}
          user={user}
          grades={grades}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
          onUserUpdated={setUser}
        />
      )}
      </ErrorBoundary>
    </AppShell>
  );
}
