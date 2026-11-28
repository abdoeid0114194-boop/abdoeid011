import React, { useState } from 'react';
import {
  BookOpen,
  BrainCircuit,
  Mic,
  FileText,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  HeartHandshake,
  Gamepad2,
} from 'lucide-react';
import { apiFetch, ApiError, setAuthToken } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, ThemeMode, UserSession } from '../types';

interface AuthGateProps {
  lang: AppLanguage;
  theme: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onAuthenticated: (user: UserSession) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gradeId, setGradeId] = useState('eg_g12');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError(t(lang, 'يرجى كتابة الاسم الكامل (حرفان على الأقل).', 'Please enter your full name.'));
      return;
    }
    if (!email.includes('@')) {
      setError(t(lang, 'يرجى إدخال بريد إلكتروني صحيح.', 'Please enter a valid email address.'));
      return;
    }
    if (password.length < 6) {
      setError(t(lang, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.', 'Password must be at least 6 characters.'));
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, password, gradeId };
      const data = await apiFetch<{ token: string; user: UserSession }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تسجيل الدخول.', 'Authentication failed.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserSession }>('/auth/demo-login', {
        method: 'POST',
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر الدخول التجريبي.', 'Demo login failed.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-100/90 via-indigo-50/80 to-amber-100/80 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-8 border-b border-sky-200/80 bg-white/45 px-6 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/40">
        <span className="font-display text-lg font-extrabold tracking-tight text-blue-700 whitespace-nowrap shrink-0 dark:text-sky-400">
          NEXUS STUDY AI
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <a href="#features" className="hover:text-blue-700 dark:hover:text-white whitespace-nowrap shrink-0">
            {t(lang, 'المميزات التعليمية', 'Capabilities')}
          </a>
          <a href="#curriculum-info" className="hover:text-blue-700 dark:hover:text-white whitespace-nowrap shrink-0">
            {t(lang, 'المناهج والألعاب', 'Curriculum & Games')}
          </a>
          <button
            type="button"
            onClick={onToggleLang}
            className="hover:text-blue-700 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? 'English' : 'العربية'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="hover:text-blue-700 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? t(lang, 'الوضع النهاري', 'Light Mode') : t(lang, 'الوضع الليلي', 'Dark Mode')}
          </button>
        </nav>
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {t(lang, 'دخول تجريبي سريع', 'Quick Demo')}
        </button>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-10 px-6 py-8 lg:grid-cols-12">
        <section className="flex flex-col justify-between gap-7 lg:col-span-7">
          <div className="space-y-4 animate-fade-slide-up">
            <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
              {t(lang, 'منصة التعليم الذكي · المرحلة الثانوية المصرية وما بعدها', 'Intelligent Study Workspace · Egyptian Secondary & Beyond')}
            </p>
            <h1 className="font-display text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl dark:text-white">
              {t(
                lang,
                'مدرّسك الشخصي المتكامل للشرح، مساعد المذاكرة، وألعاب الحفظ الذكية.',
                'Your complete personal AI tutor for lessons, study coaching, and interactive memory games.'
              )}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {t(
                lang,
                'ادرس دروسك المنهجية بمصادر موثقة، تكلّم مع مساعد المذاكرة لتنظيم وقتك، العب ألعاب حفظ في كل مادة، وحوّل أي درس إلى خريطة ذهنية وحوار صوتي.',
                'Study grounded curriculum lessons, talk with the Study Coach, play recall games in every subject, and explore interactive mind maps and dual-teacher voice classes.'
              )}
            </p>
          </div>

          {/* Animated Entry Artwork Stage */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-teal-50 via-sky-50 to-amber-50 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
            {!imgFailed ? (
              <img
                src="/src/assets/images/hero_welcome_study_scene_1795883856400.jpg"
                alt={t(lang, 'مكتب مذاكرة مشرق بكتب علمية ومنشور ضوئي متحرك', 'Sunlit inspiring study workspace with glowing science books and prism')}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-64 w-full object-cover sm:h-72 animate-hero-breath"
              />
            ) : (
              <div className="flex h-64 w-full items-center justify-center sm:h-72">
                <BookOpen className="h-14 w-14 text-teal-600" />
              </div>
            )}

            {/* Animated Floating Geometric & Science SVG Accents (Compositor-only transforms) */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <svg
                className="animate-float-slow absolute start-4 top-4 h-12 w-12 drop-shadow-md"
                viewBox="0 0 48 48"
                fill="none"
              >
                <circle cx="24" cy="24" r="20" fill="#0D9488" fillOpacity="0.88" />
                <ellipse cx="24" cy="24" rx="13" ry="6" stroke="#FFFFFF" strokeWidth="2" transform="rotate(30 24 24)" />
                <ellipse cx="24" cy="24" rx="13" ry="6" stroke="#FEF08A" strokeWidth="2" transform="rotate(-30 24 24)" />
                <circle cx="24" cy="24" r="3" fill="#FFFFFF" />
              </svg>

              <svg
                className="animate-float-reverse absolute bottom-4 end-4 h-12 w-12 drop-shadow-md"
                viewBox="0 0 48 48"
                fill="none"
              >
                <rect x="6" y="6" width="36" height="36" rx="12" fill="#4F46E5" fillOpacity="0.88" />
                <path d="M24 13L34 31H14L24 13Z" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
                <circle cx="24" cy="25" r="2.5" fill="#FDE047" />
              </svg>

              <svg
                className="animate-orbit-gentle absolute end-16 top-5 h-9 w-9 opacity-90"
                viewBox="0 0 36 36"
                fill="none"
              >
                <circle cx="18" cy="18" r="14" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 4" />
                <circle cx="18" cy="4" r="3" fill="#F59E0B" />
              </svg>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-900/55 to-transparent px-5 pb-4 pt-10 text-white">
              <p className="font-display text-sm font-bold drop-shadow-sm">
                {t(lang, 'بيئة مذاكرة تفاعلية تفتح النفس — ابدأ رحلتك اليوم', 'An uplifting interactive workspace for daily study')}
              </p>
            </div>
          </div>

          {/* Colorful Feature Showcase Grid */}
          <div id="features" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-4 dark:border-rose-900/40 dark:bg-slate-900">
              <div className="mb-1.5 flex items-center gap-2 text-rose-700 dark:text-rose-400">
                <HeartHandshake className="h-4 w-4" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'مساعد المذاكرة', 'Study Coach')}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(lang, 'حوار لحل التسويف والتراكم مع مؤقت تركيز وخطة فورية.', 'Overcome study blocks with step-by-step plans & focus timer.')}
              </p>
            </div>

            <div id="curriculum-info" className="rounded-xl border border-violet-200/80 bg-violet-50/70 p-4 dark:border-violet-900/40 dark:bg-slate-900">
              <div className="mb-1.5 flex items-center gap-2 text-violet-700 dark:text-violet-400">
                <Gamepad2 className="h-4 w-4" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'ألعاب الحفظ لكل مادة', 'Memory Games')}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(lang, 'تطابق البطاقات، سباق الحفظ السريع، وأكمل القانون.', 'Flip match, 60s blitz, and formula cloze for every subject.')}
              </p>
            </div>

            <div className="rounded-xl border border-teal-200/80 bg-teal-50/70 p-4 dark:border-teal-900/40 dark:bg-slate-900">
              <div className="mb-1.5 flex items-center gap-2 text-teal-700 dark:text-teal-400">
                <BrainCircuit className="h-4 w-4" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'خرائط ذهنية تفاعلية', 'Interactive Mind Maps')}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(lang, 'تحريك وتعديل الفروع والتبديل بين 4 عروض وتصدير PNG/PDF.', 'Pan, edit nodes, 4 layouts, and export PNG/PDF.')}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/40 dark:bg-slate-900">
              <div className="mb-1.5 flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <Mic className="h-4 w-4" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'فصل صوتي بمدرسَين', 'Dual-Teacher Voice')}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(lang, 'حوار ذكي بين مدرسين مع مقاطعة الطالب بالصوت.', 'Two AI teachers discussing with live voice interruption.')}
              </p>
            </div>

            <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-4 dark:border-sky-900/40 dark:bg-slate-900">
              <div className="mb-1.5 flex items-center gap-2 text-sky-700 dark:text-sky-400">
                <FileText className="h-4 w-4" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'تحليل PDF بالصفحة', 'Page-Cited PDF')}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(lang, 'استخراج الدروس والمفاهيم والأسئلة مع رقم الصفحة.', 'Extract lessons, definitions, and questions by page.')}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/40 dark:bg-slate-900">
              <div className="mb-1.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <BookOpen className="h-4 w-4" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'مناهج وامتحانات ذكية', 'Grounded Curriculum')}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(lang, 'تصحيح يشرح سبب صحة وخطأ كل خيار مع تتبع التقدم.', 'Detailed why-right/wrong grading and mastery tracking.')}
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-center lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6 flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); }}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-950 dark:text-sky-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {t(lang, 'تسجيل الدخول', 'Sign In')}
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(null); }}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-950 dark:text-sky-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {t(lang, 'حساب طالب جديد', 'Create Account')}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(lang, 'الاسم الكامل', 'Full Name')}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t(lang, 'مثال: سارة محمود', 'e.g. Sara Mahmoud')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(lang, 'البريد الإلكتروني', 'Email Address')}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@nexus.edu.eg"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(lang, 'كلمة المرور', 'Password')}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-grade" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(lang, 'الصف الدراسي (مصر)', 'Grade Level (Egypt)')}
                  </label>
                  <select
                    id="auth-grade"
                    value={gradeId}
                    onChange={(e) => setGradeId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="eg_g10">{t(lang, 'الصف الأول الثانوي', 'Grade 10 (1st Secondary)')}</option>
                    <option value="eg_g11">{t(lang, 'الصف الثاني الثانوي', 'Grade 11 (2nd Secondary)')}</option>
                    <option value="eg_g12">{t(lang, 'الصف الثالث الثانوي', 'Grade 12 (3rd Secondary)')}</option>
                  </select>
                </div>
              )}

              {error && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:brightness-110 disabled:opacity-60"
              >
                <span>{mode === 'login' ? t(lang, 'دخول إلى المنصة', 'Sign In') : t(lang, 'إنشاء الحساب والبدء', 'Create Student Account')}</span>
                <DirArrow className="h-4 w-4" />
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-xs text-slate-400">{t(lang, 'أو للتجربة الفورية', 'Or explore immediately')}</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-300 bg-teal-50/70 px-4 py-2.5 text-sm font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-60 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200 dark:hover:bg-teal-950/60"
            >
              <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>{t(lang, 'الدخول كطالب تجريبي (الصف الثالث الثانوي)', 'Enter Demo Student (Grade 12)')}</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
