import React, { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Target,
  MessageSquare,
  HeartHandshake,
  Gamepad2,
  GitFork,
  Radio,
  FileText,
  ClipboardCheck,
  Layers,
  Shield,
  Settings,
  Bell,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { NAV_ITEMS, t } from '../lib/i18n';
import type { AppLanguage, NavSection, ThemeMode, UserSession } from '../types';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface AppShellProps {
  lang: AppLanguage;
  theme: ThemeMode;
  user: UserSession;
  activeSection: NavSection;
  notifications: NotificationItem[];
  onNavigate: (section: NavSection) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onMarkNotificationRead: (id: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const SECTION_ICONS: Record<NavSection, React.ComponentType<{ className?: string }>> = {
  home: LayoutDashboard,
  curriculum: BookOpen,
  goals: Target,
  tutor: MessageSquare,
  coach: HeartHandshake,
  games: Gamepad2,
  mindmap: GitFork,
  classroom: Radio,
  documents: FileText,
  exams: ClipboardCheck,
  revision: Layers,
  admin: Shield,
  settings: Settings,
};

const SECTION_ACCENTS: Record<NavSection, string> = {
  home: 'text-blue-600 dark:text-sky-400',
  curriculum: 'text-emerald-600 dark:text-emerald-400',
  goals: 'text-rose-600 dark:text-amber-300',
  tutor: 'text-indigo-600 dark:text-indigo-400',
  coach: 'text-pink-600 dark:text-rose-400',
  games: 'text-violet-600 dark:text-violet-400',
  mindmap: 'text-teal-600 dark:text-teal-400',
  classroom: 'text-amber-600 dark:text-amber-400',
  documents: 'text-sky-600 dark:text-sky-400',
  exams: 'text-orange-600 dark:text-orange-400',
  revision: 'text-cyan-600 dark:text-cyan-400',
  admin: 'text-slate-600 dark:text-slate-300',
  settings: 'text-slate-600 dark:text-slate-300',
};

export const AppShell: React.FC<AppShellProps> = ({
  lang,
  theme,
  user,
  activeSection,
  notifications,
  onNavigate,
  onToggleLang,
  onToggleTheme,
  onMarkNotificationRead,
  onLogout,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((i) => i.id === activeSection) ?? NAV_ITEMS[0];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="relative flex min-h-screen bg-gradient-to-br from-sky-100/80 via-indigo-50/75 to-amber-50/85 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      {/* Subtle Animated Decorative Floating Shapes */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-45 dark:opacity-20" aria-hidden="true">
        <svg className="animate-float-slow absolute end-10 top-24 h-24 w-24 text-sky-300 dark:text-sky-800" viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="40" fill="currentColor" fillOpacity="0.35" />
          <circle cx="50" cy="50" r="24" stroke="currentColor" strokeWidth="3" strokeDasharray="6 6" />
        </svg>
        <svg className="animate-float-reverse absolute bottom-12 start-72 h-20 w-20 text-amber-300 dark:text-amber-900" viewBox="0 0 80 80" fill="none">
          <rect x="14" y="14" width="52" height="52" rx="16" fill="currentColor" fillOpacity="0.32" />
        </svg>
      </div>

      {/* Desktop Sidebar */}
      <aside className="no-print relative z-10 hidden w-64 shrink-0 flex-col border-e border-sky-200/80 bg-gradient-to-b from-indigo-50/95 via-sky-50/90 to-teal-50/90 backdrop-blur lg:flex dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        <div className="flex h-16 items-center justify-between border-b border-sky-200/80 px-5 dark:border-slate-800">
          <span className="font-display text-base font-extrabold tracking-tight bg-gradient-to-r from-blue-700 via-indigo-600 to-teal-600 bg-clip-text text-transparent whitespace-nowrap dark:text-sky-400">
            NEXUS STUDY AI
          </span>
        </div>

        <nav aria-label={t(lang, 'القائمة الرئيسية', 'Primary Navigation')} className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = SECTION_ICONS[item.id];
            const isActive = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : SECTION_ACCENTS[item.id]}`} />
                <span className="truncate">{lang === 'en' ? item.en : item.ar}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/80 p-4 dark:border-slate-800">
          <div className="mb-3">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {user.gradeName} · {user.role === 'admin' ? t(lang, 'مسؤول', 'Admin') : t(lang, 'طالب', 'Student')}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t(lang, 'تسجيل الخروج', 'Sign Out')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-gradient-to-b from-indigo-50 via-sky-50 to-teal-50 p-4 dark:from-slate-900 dark:to-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-sky-200 pb-3 dark:border-slate-800">
              <span className="font-display text-base font-extrabold text-blue-700 dark:text-sky-400">
                NEXUS STUDY AI
              </span>
              <button
                type="button"
                aria-label={t(lang, 'إغلاق القائمة', 'Close Menu')}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = SECTION_ICONS[item.id];
                const isActive = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : SECTION_ACCENTS[item.id]}`} />
                    <span>{lang === 'en' ? item.en : item.ar}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={onLogout}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white/70 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t(lang, 'تسجيل الخروج', 'Sign Out')}</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-8 border-b border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-indigo-50/90 to-amber-50/90 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:from-slate-900/95 dark:via-slate-900/95 dark:to-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label={t(lang, 'فتح القائمة', 'Open Navigation')}
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              {lang === 'en' ? activeNav.en : activeNav.ar}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
            <span>{user.country}</span>
            <span aria-hidden="true">·</span>
            <span>{user.gradeName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{t(lang, `هدف اليوم: ${user.dailyGoalMinutes} د`, `Daily Goal: ${user.dailyGoalMinutes}m`)}</span>
          </div>

          <div className="relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label={t(lang, 'تبديل اللغة', 'Switch Language')}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {lang === 'ar' ? 'EN' : 'AR'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t(lang, 'الوضع النهاري', 'Light Mode') : t(lang, 'الوضع الليلي', 'Dark Mode')}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={t(lang, `الإشعارات (${unreadCount})`, `Notifications (${unreadCount})`)}
              className="relative rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums"
                >
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute end-0 top-12 z-40 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {t(lang, 'الإشعارات', 'Notifications')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    {t(lang, 'إغلاق', 'Close')}
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    {t(lang, 'لا توجد إشعارات جديدة.', 'No notifications yet.')}
                  </p>
                ) : (
                  <ul className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.map((n) => (
                      <li
                        key={n.id}
                        className={`rounded-lg p-2.5 text-xs ${
                          n.isRead
                            ? 'bg-slate-50 text-slate-600 dark:bg-slate-800/40 dark:text-slate-400'
                            : 'bg-blue-50 text-slate-900 dark:bg-sky-950/40 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold">{n.title}</p>
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => onMarkNotificationRead(n.id)}
                              className="shrink-0 text-[11px] font-semibold text-blue-700 dark:text-sky-400"
                            >
                              {t(lang, 'تمت القراءة', 'Mark read')}
                            </button>
                          )}
                        </div>
                        <p className="mt-1 leading-relaxed">{n.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};
