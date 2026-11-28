import React, { useState } from 'react';
import { Save, HelpCircle, ShieldCheck } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, GradeInfo, ThemeMode, UserSession } from '../types';

interface SettingsViewProps {
  lang: AppLanguage;
  theme: ThemeMode;
  user: UserSession;
  grades: GradeInfo[];
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onUserUpdated: (user: UserSession) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  theme,
  user,
  grades,
  onToggleLang,
  onToggleTheme,
  onUserUpdated,
}) => {
  const [name, setName] = useState(user.name);
  const [gradeId, setGradeId] = useState(user.gradeId);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(user.dailyGoalMinutes);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await apiFetch<{ user: UserSession }>('/student/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, gradeId, dailyGoalMinutes }),
      });
      onUserUpdated(res.user);
      setSavedMsg(t(lang, 'تم حفظ بيانات الطالب والصف الدراسي بنجاح.', 'Profile updated successfully.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تحديث الملف.', 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <section className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/85 via-white to-indigo-50/75 p-6 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        <h2 className="mb-4 font-display text-lg font-bold text-slate-900 dark:text-white">
          {t(lang, 'إعدادات الملف التعليمي للطالب', 'Student Profile & Grade Setup')}
        </h2>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="prof-name" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t(lang, 'الاسم', 'Name')}
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-grade" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t(lang, 'الصف الدراسي', 'Grade Level')}
            </label>
            <select
              id="prof-grade"
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {lang === 'en' ? g.nameEn : g.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-goal" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t(lang, 'هدف المذاكرة اليومي (دقيقة)', 'Daily Goal (minutes)')}
            </label>
            <input
              id="prof-goal"
              type="number"
              min={15}
              max={360}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onToggleTheme}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {theme === 'dark' ? t(lang, 'التبديل للوضع النهاري', 'Switch to Light Mode') : t(lang, 'التبديل للوضع الليلي', 'Switch to Dark Mode')}
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {lang === 'ar' ? 'Switch to English (LTR)' : 'التبديل للعربية (RTL)'}
              </button>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? t(lang, 'جاري الحفظ...', 'Saving...') : t(lang, 'حفظ التغييرات', 'Save Changes')}</span>
            </button>
          </div>
        </form>
        {savedMsg && <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">{savedMsg}</p>}
        {error && <p className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
      </section>

      {/* Subscription Tiers & Help Center */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/75 via-white to-teal-50/65 p-6 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t(lang, 'باقات الاشتراك والأمان', 'Plans & Data Privacy')}
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {t(
              lang,
              `خطتك الحالية: ${user.planTier.toUpperCase()} · بياناتك ومحادثاتك محفوظة ومفصولة لكل حساب، وجميع البيانات التعليمية محمية على الخادم.`,
              `Current tier: ${user.planTier.toUpperCase()} · Student memory and uploaded PDFs are strictly scoped per account.`
            )}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl border border-slate-200 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="font-bold text-slate-900 dark:text-white">Free</p>
              <p className="mt-1 text-slate-500 dark:text-slate-400">5 PDFs / mo</p>
            </div>
            <div className="rounded-xl border border-sky-500 bg-sky-50/90 p-3 dark:border-sky-500 dark:bg-sky-950/30">
              <p className="font-bold text-sky-800 dark:text-sky-300">Pro Student</p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">Unlimited Maps & Voice</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="font-bold text-slate-900 dark:text-white">School</p>
              <p className="mt-1 text-slate-500 dark:text-slate-400">Admin & Multi-Grade</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/75 via-white to-rose-50/65 p-6 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-amber-700 dark:text-amber-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t(lang, 'مركز المساعدة السريع', 'Quick Help Center')}
            </h3>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <li>• {t(lang, 'لإضافة دروس جديدة للمنهج: انتقل إلى لوحة المسؤول وفعّل رمز المسؤول.', 'To add grounded lessons: open Admin Center and authenticate.')}</li>
            <li>• {t(lang, 'في أهداف المذاكرة: حدد درسك واعرض ما يجب حفظه وفهمه ثم سمّع إجابتك بالكتابة أو المايك.', 'In Study Goals: choose any lesson to review what to memorize & practice, then recite your answer.')}</li>
            <li>• {t(lang, 'في الخريطة الذهنية: اضغط على أي عقدة للتعديل أو سماع شرحها صوتيًا أو تصديرها.', 'In Mind Maps: click any node to edit, listen to its voice explanation, or export.')}</li>
          </ul>
        </section>
      </div>
    </div>
  );
};
