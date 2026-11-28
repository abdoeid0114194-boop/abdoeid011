import React, { useEffect, useState } from 'react';
import { Shield, Plus, Activity, Pencil, BookPlus } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, EngineHealth, GradeInfo, LessonSummary, SubjectInfo, UserSession } from '../types';

interface AdminCenterViewProps {
  lang: AppLanguage;
  user: UserSession;
  grades: GradeInfo[];
  subjects: SubjectInfo[];
  lessons: LessonSummary[];
  onUserUpdated: (user: UserSession) => void;
  onLessonAdded: () => void;
}

export const AdminCenterView: React.FC<AdminCenterViewProps> = ({
  lang,
  user,
  grades,
  subjects,
  lessons,
  onUserUpdated,
  onLessonAdded,
}) => {
  const [passcode, setPasscode] = useState('');
  const [adminStatus, setAdminStatus] = useState<{ hasEnvPasscode: boolean; isClaimed: boolean } | null>(null);
  const [overview, setOverview] = useState<{
    health: EngineHealth;
    counts: { studentsCount: number; lessonsCount: number; docsCount: number };
    usageLogs: Array<{
      id: string;
      task: string;
      provider: string;
      model: string;
      status: string;
      latency_ms: number;
      fallback_reason?: string | null;
      created_at: string;
    }>;
    auditLogs: Array<{ id: string; action: string; target: string; created_at: string }>;
  } | null>(null);

  const [editingLessonId, setEditingLessonId] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'subj_eg12_chem');
  const [unitTitleAr, setUnitTitleAr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [sourceBook, setSourceBook] = useState('كتاب الوزارة — الصف الثالث الثانوي');
  const [semester, setSemester] = useState('الفصل الدراسي الأول والثاني');
  const [pageRange, setPageRange] = useState('ص 1 – 12');
  const [content, setContent] = useState('');

  // New subject form
  const [newSubjGradeId, setNewSubjGradeId] = useState(grades[0]?.id || 'eg_g12');
  const [newSubjNameAr, setNewSubjNameAr] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ hasEnvPasscode: boolean; isClaimed: boolean }>('/admin/status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user.role === 'admin') {
      apiFetch<typeof overview>('/admin/overview')
        .then(setOverview)
        .catch(() => {});
    }
  }, [user.role]);

  function handleSelectLessonToEdit(lessonId: string) {
    setEditingLessonId(lessonId);
    if (!lessonId) {
      setUnitTitleAr('');
      setTitleAr('');
      setContent('');
      return;
    }
    const found = lessons.find((l) => l.id === lessonId);
    if (found) {
      setSubjectId(found.subjectId);
      setUnitTitleAr(found.unitTitleAr);
      setTitleAr(found.titleAr);
      setSourceBook(found.sourceBook);
      setPageRange(found.pageRange);
      setSemester(found.semester || 'الفصل الدراسي الأول والثاني');
      setContent('');
    }
  }

  async function handleClaimAdmin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ user: UserSession }>('/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      onUserUpdated(res.user);
      setPasscode('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر التحقق من رمز المسؤول.', 'Admin verification failed.'));
    }
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      if (editingLessonId) {
        await apiFetch(`/admin/lessons/${editingLessonId}`, {
          method: 'PUT',
          body: JSON.stringify({
            unitTitleAr,
            titleAr,
            sourceBook,
            semester,
            pageRange,
            content,
          }),
        });
        setStatusMsg(t(lang, 'تم تحديث بيانات الدرس بنجاح وتسجيل العملية.', 'Lesson updated and logged.'));
      } else {
        await apiFetch('/admin/lessons', {
          method: 'POST',
          body: JSON.stringify({
            subjectId,
            unitTitleAr,
            titleAr,
            sourceBook,
            semester,
            pageRange,
            content,
          }),
        });
        setStatusMsg(t(lang, 'تمت إضافة الدرس إلى المنهج بنجاح وتسجيل العملية في سجل الإدارة.', 'Lesson added and logged in audit trail.'));
      }
      setEditingLessonId('');
      setUnitTitleAr('');
      setTitleAr('');
      setContent('');
      onLessonAdded();
      const refreshed = await apiFetch<typeof overview>('/admin/overview');
      setOverview(refreshed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر حفظ الدرس.', 'Failed to save lesson.'));
    }
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch('/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          gradeId: newSubjGradeId,
          nameAr: newSubjNameAr,
          code: newSubjCode || 'SUBJ-NEW',
        }),
      });
      setNewSubjNameAr('');
      setNewSubjCode('');
      setStatusMsg(t(lang, 'تمت إضافة المادة الجديدة بنجاح.', 'Subject added successfully.'));
      onLessonAdded();
      const refreshed = await apiFetch<typeof overview>('/admin/overview');
      setOverview(refreshed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر إضافة المادة.', 'Failed to add subject.'));
    }
  }

  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2 text-blue-700 dark:text-sky-400">
          <Shield className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t(lang, 'الدخول إلى لوحة تحكم المسؤول', 'NEXUS Admin Control Center')}
          </h2>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {adminStatus && !adminStatus.hasEnvPasscode && !adminStatus.isClaimed
            ? t(
                lang,
                'إعداد المسؤول الأول: اختر رمز مرور من 6 أحرف على الأقل لتفعيل صلاحيات المسؤول على هذا الخادم.',
                'First-run setup: choose an admin passcode (6+ characters) to claim admin control.'
              )
            : t(lang, 'أدخل رمز المسؤول للوصول إلى إدارة المناهج ومراقبة المحرك.', 'Enter the admin passcode to access admin controls.')}
        </p>

        <form onSubmit={handleClaimAdmin} className="space-y-3">
          <label htmlFor="admin-passcode" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {t(lang, 'رمز المسؤول', 'Admin Passcode')}
          </label>
          <input
            id="admin-passcode"
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="••••••"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {error && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            {t(lang, 'تفعيل الدخول كمسؤول', 'Authenticate Admin')}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {overview && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">{t(lang, 'إجمالي الطلاب', 'Total Students')}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{overview.counts.studentsCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">{t(lang, 'الدروس الموثقة', 'Curriculum Lessons')}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{overview.counts.lessonsCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">{t(lang, 'ملفات PDF المرفوعة', 'Uploaded Documents')}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{overview.counts.docsCount}</p>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t(lang, 'حالة محرك NEXUS وموجه النماذج', 'NEXUS Adapter & Multi-Model Router')}
                </h3>
              </div>
              {overview.health.routingPolicy && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Policy: {overview.health.routingPolicy}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                <p className="font-bold text-slate-900 dark:text-white">NEXUS Engine Adapter</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{overview.health.nexusAdapter.message}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                <p className="font-bold text-slate-900 dark:text-white">
                  Gemini Multi-Model Router ({overview.health.geminiRouter.primaryModel})
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{overview.health.geminiRouter.message}</p>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Add Subject Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <BookPlus className="h-4 w-4 text-blue-700 dark:text-sky-400" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t(lang, 'إضافة مادة دراسية أو كتاب جديد', 'Add New Subject / Course')}
          </h3>
        </div>
        <form onSubmit={handleAddSubject} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <select
            value={newSubjGradeId}
            onChange={(e) => setNewSubjGradeId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
          >
            {grades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nameAr}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newSubjNameAr}
            onChange={(e) => setNewSubjNameAr(e.target.value)}
            placeholder={t(lang, 'اسم المادة (مثال: الجيولوجيا)', 'Subject name')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={newSubjCode}
            onChange={(e) => setNewSubjCode(e.target.value)}
            placeholder="GEO-301"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:col-span-2"
          >
            {t(lang, 'إضافة المادة', 'Add Subject')}
          </button>
        </form>
      </section>

      {/* Add or Edit Grounded Lesson Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {editingLessonId
              ? t(lang, 'تعديل درس منهجي حالي', 'Edit Existing Lesson')
              : t(lang, 'إضافة درس منهجي موثق جديد', 'Publish New Grounded Lesson')}
          </h3>
          <select
            value={editingLessonId}
            onChange={(e) => handleSelectLessonToEdit(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">{t(lang, '+ إنشاء درس جديد', '+ Create New Lesson')}</option>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {t(lang, 'تعديل:', 'Edit:')} {l.titleAr}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSaveLesson} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="adm-subj" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'المادة', 'Subject')}
              </label>
              <select
                id="adm-subj"
                value={subjectId}
                disabled={Boolean(editingLessonId)}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="adm-sem" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'الفصل الدراسي', 'Semester')}
              </label>
              <select
                id="adm-sem"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="الفصل الدراسي الأول">الفصل الدراسي الأول</option>
                <option value="الفصل الدراسي الثاني">الفصل الدراسي الثاني</option>
                <option value="الفصل الدراسي الأول والثاني">الفصل الدراسي الأول والثاني</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-unit" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'اسم الوحدة / الباب', 'Unit Title')}
              </label>
              <input
                id="adm-unit"
                type="text"
                value={unitTitleAr}
                onChange={(e) => setUnitTitleAr(e.target.value)}
                placeholder="الباب الرابع: الكيمياء الكهربية"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label htmlFor="adm-title" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'عنوان الدرس', 'Lesson Title')}
              </label>
              <input
                id="adm-title"
                type="text"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="الخلايا الجلفانية وجهد القطب"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label htmlFor="adm-src" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'المرجع / الكتاب', 'Source Book')}
              </label>
              <input
                id="adm-src"
                type="text"
                value={sourceBook}
                onChange={(e) => setSourceBook(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label htmlFor="adm-pg" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'الصفحات', 'Pages')}
              </label>
              <input
                id="adm-pg"
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label htmlFor="adm-content" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {editingLessonId
                ? t(lang, 'تحديث نص القسم الأول (اتركه فارغًا للإبقاء على النص الحالي)', 'Update section text (optional when editing)')
                : t(lang, 'نص المحتوى التعليمي الموثق', 'Grounded Lesson Text')}
            </label>
            <textarea
              id="adm-content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="اكتب نص الدرس العلمي هنا ليتم فهرسته للمعلم الذكي والخرائط الذهنية..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
          {statusMsg && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</p>}

          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            {editingLessonId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{editingLessonId ? t(lang, 'حفظ تعديلات الدرس', 'Save Lesson Updates') : t(lang, 'نشر الدرس في المنهج', 'Publish Lesson')}</span>
          </button>
        </form>
      </section>

      {overview && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
              {t(lang, 'سجل استخدام نماذج الذكاء الاصطناعي', 'AI Usage Logs')}
            </h3>
            {overview.usageLogs.length === 0 ? (
              <p className="text-xs text-slate-500">{t(lang, 'لا توجد طلبات مسجلة بعد.', 'No AI requests logged yet.')}</p>
            ) : (
              <div className="max-h-60 overflow-y-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 text-start">Task</th>
                      <th className="py-2 text-start">Provider / Model</th>
                      <th className="py-2 text-start">Status</th>
                      <th className="py-2 text-end">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.usageLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 font-medium">{l.task}</td>
                        <td className="py-2 font-mono text-[11px]">
                          {l.provider}: {l.model}
                          {l.fallback_reason ? ` (${l.fallback_reason})` : ''}
                        </td>
                        <td className="py-2">{l.status}</td>
                        <td className="py-2 text-end tabular-nums">{l.latency_ms}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
              {t(lang, 'سجل العمليات الإدارية', 'Admin Audit Trail')}
            </h3>
            {overview.auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500">{t(lang, 'لا توجد عمليات بعد.', 'No audit entries yet.')}</p>
            ) : (
              <ul className="max-h-60 space-y-2 overflow-y-auto text-xs">
                {overview.auditLogs.map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                    <span className="font-semibold">{a.action}</span>
                    <span className="text-slate-500">{a.target}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
