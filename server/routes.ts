import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { extractText, getDocumentProxy } from 'unpdf';
import { db } from './db';
import { hashPassword, verifyPassword } from './seed';
import {
  analyzeDocumentPages,
  checkEngineHealth,
  evaluateRecitationWithAi,
  extractPdfPagesViaOcr,
  generateClassroomContinuation,
  generateClassroomDialogue,
  generateClassroomInterruptionReply,
  generateCustomLessonGoals,
  generateExamQuestions,
  generateMemoryGameDeck,
  generateMindMapStructure,
  generateRevisionBundle,
  generateSpeechAudio,
  generateStudyCoachReply,
  generateTutorReply,
  getStudentMemoryProfile,
  summarizeClassroomSession,
  transcribeStudentSpeech,
} from './nexusOrchestrator';
import {
  calculateNextReview,
  chunkDocumentPages,
  gradeExamSubmission,
  normalizeArabicText,
  searchGroundedChunks,
  validateMindMapLinks,
} from '../src/utils/studyMath';
import { evaluateRecitation } from '../src/utils/studyGoalsEngine';
import { buildVisualExplanationSpec } from '../src/utils/visualExplainerEngine';
import type {
  ClassroomTurn,
  ExplanationMode,
  GroundedCitation,
  LessonDetail,
  MindMapLink,
  MindMapNodeData,
  UserSession,
} from '../src/types';

interface AuthedRequest extends Request {
  user?: UserSession;
  tokenHash?: string;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB limit
    files: 1,
  },
});

// Simple in-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const arr = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length >= maxRequests) {
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح من الطلبات مؤقتًا. يرجى الانتظار لحظة والمحاولة مجددًا.',
      });
      return;
    }
    arr.push(now);
    rateBuckets.set(key, arr);
    next();
  };
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createSessionToken(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return token;
}

function mapUserRow(row: Record<string, unknown>): UserSession {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: row.role === 'admin' ? 'admin' : 'student',
    country: String(row.country),
    educationSystem: String(row.education_system),
    gradeId: String(row.grade_id),
    gradeName: String(row.grade_name),
    semester: String(row.semester),
    preferredSubjects: JSON.parse(String(row.preferred_subjects_json || '[]')) as string[],
    dailyGoalMinutes: Number(row.daily_goal_minutes || 60),
    planTier: (['free', 'pro', 'institution'].includes(String(row.plan_tier))
      ? String(row.plan_tier)
      : 'free') as UserSession['planTier'],
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }

  const tokenHash = hashToken(token);
  const session = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!session || new Date(session.expires_at).getTime() < Date.now()) {
    if (session) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    }
    res.status(401).json({ error: 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجددًا.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(session.user_id) as Record<string, unknown> | undefined;
  if (!userRow) {
    res.status(401).json({ error: 'الحساب غير موجود.' });
    return;
  }

  req.user = mapUserRow(userRow);
  req.tokenHash = tokenHash;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'صلاحيات المسؤول مطلوبة للوصول إلى هذا القسم.' });
    return;
  }
  next();
}

function handleAiError(res: Response, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY_MISSING')) {
    res.status(503).json({
      error:
        'مفتاح الذكاء الاصطناعي (GEMINI_API_KEY) غير متوفر على الخادم حاليًا. يرجى ضبطه في لوحة الأسرار (Settings > Secrets).',
      code: 'GEMINI_API_KEY_MISSING',
    });
    return;
  }
  if (msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED')) {
    res.status(502).json({
      error:
        'الخادم متصل بالفعل، لكن القيمة المخزنة حاليًا في GEMINI_API_KEY على الخادم يرفضها مزود Gemini API. يرجى تحديث المفتاح الفعّال في إعدادات الأسرار (Settings > Secrets) ثم إعادة تشغيل الخادم.',
      code: 'ACCESS_TOKEN_TYPE_UNSUPPORTED',
    });
    return;
  }
  if (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API key not valid') ||
    msg.includes('API_KEY_INVALID')
  ) {
    res.status(502).json({
      error: 'مفتاح Gemini API على الخادم غير صالح أو غير مفعّل حاليًا. يرجى مراجعة قيمة GEMINI_API_KEY في Settings > Secrets.',
      code: 'API_KEY_INVALID',
    });
    return;
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'تم استنفاد حصة الطلبات مؤقتًا لدى مزود الذكاء الاصطناعي. حاول مجددًا بعد قليل.',
      code: 'RATE_LIMITED',
    });
    return;
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
    res.status(503).json({
      error: 'مزود الذكاء الاصطناعي يواجه ضغطًا مؤقتًا الآن. يرجى المحاولة مرة أخرى بعد ثوانٍ.',
      code: 'MODEL_UNAVAILABLE',
    });
    return;
  }
  res.status(500).json({
    error: 'حدث خطأ أثناء معالجة طلب الذكاء الاصطناعي على الخادم.',
    detail: msg.slice(0, 180),
  });
}

function getAllGroundedCurriculumChunks(): Array<{
  id: string;
  lessonId: string;
  sourceTitle: string;
  pageNumber: number;
  text: string;
}> {
  const rows = db
    .prepare(`
      SELECT ls.id, ls.lesson_id, ls.heading, ls.content, ls.page_number,
             l.title_ar, l.source_book
      FROM lesson_sections ls
      JOIN lessons l ON l.id = ls.lesson_id
    `)
    .all() as Array<{
    id: string;
    lesson_id: string;
    heading: string;
    content: string;
    page_number: number;
    title_ar: string;
    source_book: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    lessonId: r.lesson_id,
    sourceTitle: `${r.title_ar} — ${r.source_book}`,
    pageNumber: r.page_number,
    text: `${r.heading}: ${r.content}`,
  }));
}

function getLessonContentText(lessonId: string): { title: string; subjectName: string; content: string } | null {
  const lesson = db
    .prepare(`
      SELECT l.*, s.name_ar as subject_name
      FROM lessons l
      JOIN subjects s ON s.id = l.subject_id
      WHERE l.id = ?
    `)
    .get(lessonId) as Record<string, unknown> | undefined;
  if (!lesson) return null;

  const sections = db
    .prepare('SELECT heading, content, page_number FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order ASC')
    .all(lessonId) as Array<{ heading: string; content: string; page_number: number }>;

  const defs = JSON.parse(String(lesson.definitions_json || '[]')) as Array<{ term: string; definition: string }>;
  const laws = JSON.parse(String(lesson.laws_json || '[]')) as Array<{ title: string; formula: string; explanation: string }>;

  const contentParts = [
    `المصدر: ${String(lesson.source_book)} (${String(lesson.page_range)})`,
    ...sections.map((s) => `${s.heading} (ص ${s.page_number}): ${s.content}`),
    ...defs.map((d) => `تعريف ${d.term}: ${d.definition}`),
    ...laws.map((l) => `قانون ${l.title} (${l.formula}): ${l.explanation}`),
  ];

  return {
    title: String(lesson.title_ar),
    subjectName: String(lesson.subject_name),
    content: contentParts.join('\n\n'),
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Health & Engine Status (Public)
  router.get('/health', async (_req, res) => {
    const health = await checkEngineHealth();
    res.json(health);
  });

  // Auth: Register
  router.post('/auth/register', rateLimit(20, 60_000), (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const gradeId = String(req.body?.gradeId || 'eg_g12');

    if (name.length < 2 || !email.includes('@') || password.length < 6) {
      res.status(400).json({
        error: 'يرجى إدخال الاسم، بريد إلكتروني صحيح، وكلمة مرور لا تقل عن 6 أحرف.',
      });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل.' });
      return;
    }

    const gradeRow = db
      .prepare('SELECT id, country, system_name, name_ar FROM grades WHERE id = ?')
      .get(gradeId) as { id: string; country: string; system_name: string; name_ar: string } | undefined;

    const chosenGrade = gradeRow ?? {
      id: 'eg_g12',
      country: 'مصر',
      system_name: 'الثانوية العامة المصرية',
      name_ar: 'الصف الثالث الثانوي',
    };

    const subjectRows = db
      .prepare('SELECT id FROM subjects WHERE grade_id = ?')
      .all(chosenGrade.id) as Array<{ id: string }>;

    const userId = `usr_${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (
        id, name, email, password_hash, role, country, education_system,
        grade_id, grade_name, semester, preferred_subjects_json, daily_goal_minutes, plan_tier, created_at
      ) VALUES (?, ?, ?, ?, 'student', ?, ?, ?, ?, 'الفصل الدراسي الأول والثاني', ?, 60, 'free', ?)
    `).run(
      userId,
      name,
      email,
      hashPassword(password),
      chosenGrade.country,
      chosenGrade.system_name,
      chosenGrade.id,
      chosenGrade.name_ar,
      JSON.stringify(subjectRows.map((s) => s.id)),
      now
    );

    db.prepare(`
      INSERT INTO notifications (id, user_id, title, body, is_read, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(
      `notif_${crypto.randomUUID()}`,
      userId,
      'مرحبًا بك في NEXUS STUDY AI',
      `تم إعداد حسابك لمرحلة ${chosenGrade.name_ar}.`,
      now
    );

    const token = createSessionToken(userId);
    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    res.status(201).json({ token, user: mapUserRow(created) });
  });

  // Auth: Login
  router.post('/auth/login', rateLimit(25, 60_000), (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
      return;
    }

    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | Record<string, unknown>
      | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }

    const token = createSessionToken(String(row.id));
    res.json({ token, user: mapUserRow(row) });
  });

  // Auth: Quick Demo Student Login (deterministic demo user for exploration)
  router.post('/auth/demo-login', (_req, res) => {
    const row = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get('usr_demo_student') as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'الحساب التجريبي غير متوفر.' });
      return;
    }
    const token = createSessionToken(String(row.id));
    res.json({ token, user: mapUserRow(row) });
  });

  // Auth: Logout
  router.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.tokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.tokenHash);
    }
    res.json({ ok: true });
  });

  // Auth: Me
  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // Student Profile Update
  router.get('/student/profile', requireAuth, (req: AuthedRequest, res) => {
    res.json({ profile: req.user });
  });

  router.put('/student/profile', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const name = String(req.body?.name || req.user!.name).trim();
    const gradeId = String(req.body?.gradeId || req.user!.gradeId);
    const semester = String(req.body?.semester || req.user!.semester);
    const dailyGoalMinutes = Math.max(15, Math.min(480, Number(req.body?.dailyGoalMinutes || req.user!.dailyGoalMinutes)));
    const preferredSubjects = Array.isArray(req.body?.preferredSubjects)
      ? req.body.preferredSubjects.map(String)
      : req.user!.preferredSubjects;

    const gradeRow = db
      .prepare('SELECT id, country, system_name, name_ar FROM grades WHERE id = ?')
      .get(gradeId) as { id: string; country: string; system_name: string; name_ar: string } | undefined;

    if (!name || !gradeRow) {
      res.status(400).json({ error: 'بيانات الملف الشخصي غير صالحة.' });
      return;
    }

    db.prepare(`
      UPDATE users
      SET name = ?, country = ?, education_system = ?, grade_id = ?, grade_name = ?,
          semester = ?, preferred_subjects_json = ?, daily_goal_minutes = ?
      WHERE id = ?
    `).run(
      name,
      gradeRow.country,
      gradeRow.system_name,
      gradeRow.id,
      gradeRow.name_ar,
      semester,
      JSON.stringify(preferredSubjects),
      dailyGoalMinutes,
      userId
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    res.json({ user: mapUserRow(updated) });
  });

  // Curriculum Engine: Grades, Subjects, Lessons
  router.get('/curriculum', requireAuth, (req: AuthedRequest, res) => {
    const gradeId = String(req.query.gradeId || '');
    const grades = db.prepare('SELECT * FROM grades ORDER BY id ASC').all() as Array<Record<string, unknown>>;
    const subjects = (
      gradeId
        ? db.prepare('SELECT * FROM subjects WHERE grade_id = ?').all(gradeId)
        : db.prepare('SELECT * FROM subjects').all()
    ) as Array<Record<string, unknown>>;

    const lessons = db
      .prepare(`
        SELECT l.id, l.subject_id, l.semester, l.is_sample_reference,
               l.unit_title_ar, l.unit_title_en, l.title_ar, l.title_en,
               l.source_book, l.curriculum_year, l.page_range, l.difficulty,
               g.country, g.system_name, g.stage,
               COALESCE(lp.completed, 0) as completed
        FROM lessons l
        JOIN subjects s ON s.id = l.subject_id
        JOIN grades g ON g.id = s.grade_id
        LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
        ORDER BY l.created_at ASC
      `)
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      grades: grades.map((g) => ({
        id: g.id,
        country: g.country,
        systemName: g.system_name,
        stage: g.stage,
        nameAr: g.name_ar,
        nameEn: g.name_en,
      })),
      subjects: subjects.map((s) => {
        const subjLessons = lessons.filter((l) => l.subject_id === s.id);
        const uniqueUnits = new Set(subjLessons.map((l) => l.unit_title_ar));
        return {
          id: s.id,
          gradeId: s.grade_id,
          nameAr: s.name_ar,
          nameEn: s.name_en,
          code: s.code,
          unitsCount: uniqueUnits.size,
          lessonsCount: subjLessons.length,
        };
      }),
      lessons: lessons.map((l) => ({
        id: l.id,
        subjectId: l.subject_id,
        country: l.country,
        systemName: l.system_name,
        stage: l.stage,
        semester: l.semester,
        isSampleReference: Boolean(l.is_sample_reference),
        unitTitleAr: l.unit_title_ar,
        unitTitleEn: l.unit_title_en,
        titleAr: l.title_ar,
        titleEn: l.title_en,
        sourceBook: l.source_book,
        curriculumYear: l.curriculum_year,
        pageRange: l.page_range,
        difficulty: l.difficulty,
        completed: Boolean(l.completed),
      })),
    });
  });

  router.get('/lessons/:id', requireAuth, (req: AuthedRequest, res) => {
    const lessonId = String(req.params.id);
    const row = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'الدرس غير موجود.' });
      return;
    }

    const sections = db
      .prepare('SELECT id, heading, content, page_number FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order ASC')
      .all(lessonId) as Array<{ id: string; heading: string; content: string; page_number: number }>;

    const progress = db
      .prepare('SELECT completed FROM lesson_progress WHERE user_id = ? AND lesson_id = ?')
      .get(req.user!.id, lessonId) as { completed: number } | undefined;

    const detail: LessonDetail = {
      id: String(row.id),
      subjectId: String(row.subject_id),
      unitTitleAr: String(row.unit_title_ar),
      unitTitleEn: String(row.unit_title_en),
      titleAr: String(row.title_ar),
      titleEn: String(row.title_en),
      sourceBook: String(row.source_book),
      curriculumYear: String(row.curriculum_year),
      pageRange: String(row.page_range),
      difficulty: String(row.difficulty) as LessonDetail['difficulty'],
      completed: Boolean(progress?.completed),
      objectives: JSON.parse(String(row.objectives_json || '[]')),
      keyConcepts: JSON.parse(String(row.key_concepts_json || '[]')),
      definitions: JSON.parse(String(row.definitions_json || '[]')),
      laws: JSON.parse(String(row.laws_json || '[]')),
      examples: JSON.parse(String(row.examples_json || '[]')),
      sections: sections.map((s) => ({
        id: s.id,
        heading: s.heading,
        content: s.content,
        pageNumber: s.page_number,
      })),
    };

    res.json({ lesson: detail });
  });

  router.post('/lessons/:id/complete', requireAuth, (req: AuthedRequest, res) => {
    const lessonId = String(req.params.id);
    const completed = req.body?.completed !== false ? 1 : 0;
    const exists = db.prepare('SELECT id FROM lessons WHERE id = ?').get(lessonId);
    if (!exists) {
      res.status(404).json({ error: 'الدرس غير موجود.' });
      return;
    }

    db.prepare(`
      INSERT INTO lesson_progress (user_id, lesson_id, completed, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed = excluded.completed, updated_at = excluded.updated_at
    `).run(req.user!.id, lessonId, completed, new Date().toISOString());

    res.json({ ok: true, completed: Boolean(completed) });
  });

  // Explicit Non-AI Grounded Curriculum & Document Visual Search
  router.get('/curriculum/search-explain', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim();
    const lessonId = req.query.lessonId ? String(req.query.lessonId) : undefined;
    const documentId = req.query.documentId ? String(req.query.documentId) : undefined;

    if (!q && !lessonId && !documentId) {
      res.status(400).json({ error: 'يرجى كتابة موضوع أو اختيار درس للبحث في المناهج المحفوظة.' });
      return;
    }

    const curriculumChunks = getAllGroundedCurriculumChunks();
    const docChunksRows = db
      .prepare(`
        SELECT dc.id, dc.document_id, dc.page_number, dc.text, d.file_name
        FROM document_chunks dc
        JOIN documents d ON d.id = dc.document_id
        WHERE d.user_id = ?
      `)
      .all(req.user!.id) as Array<{
      id: string;
      document_id: string;
      page_number: number;
      text: string;
      file_name: string;
    }>;

    const searchable = [
      ...curriculumChunks
        .filter((c) => !lessonId || c.lessonId === lessonId)
        .map((c) => ({
          id: c.id,
          lessonId: c.lessonId,
          sourceTitle: c.sourceTitle,
          pageNumber: c.pageNumber,
          text: c.text,
        })),
      ...docChunksRows
        .filter((d) => !documentId || d.document_id === documentId)
        .map((d) => ({
          id: d.id,
          lessonId: undefined as string | undefined,
          sourceTitle: `ملف: ${d.file_name}`,
          pageNumber: d.page_number,
          text: d.text,
        })),
    ];

    let ranked = q ? searchGroundedChunks(q, searchable, 4) : searchable.slice(0, 4).map((s) => ({ ...s, score: 1 }));

    // Fallback direct title/subject matching if section chunk rank missed
    let matchedLessonId = lessonId;
    if (!matchedLessonId && ranked.length > 0) {
      const firstHit = searchable.find((s) => s.id === ranked[0].id);
      if (firstHit?.lessonId) matchedLessonId = firstHit.lessonId;
    }

    if (!matchedLessonId && q) {
      const normQ = normalizeArabicText(q);
      const qWords = normQ.split(/\s+/).filter((w) => w.length >= 2);
      const allLessons = db
        .prepare('SELECT id, title_ar, unit_title_ar FROM lessons')
        .all() as Array<{ id: string; title_ar: string; unit_title_ar: string }>;
      let bestScore = 0;
      for (const l of allLessons) {
        const hay = normalizeArabicText(`${l.title_ar} ${l.unit_title_ar}`);
        const hits = qWords.reduce((acc, w) => (hay.includes(w) ? acc + 1 : acc), 0);
        if (hits > bestScore) {
          bestScore = hits;
          matchedLessonId = l.id;
        }
      }
    }

    let matchedLessonTitle: string | undefined;
    let subjectName: string | undefined;
    let explanationLines: string[] = [];
    let detectedFormula: string | undefined;

    if (matchedLessonId) {
      const lessonRow = db
        .prepare(`
          SELECT l.*, s.name_ar as subject_name
          FROM lessons l
          JOIN subjects s ON s.id = l.subject_id
          WHERE l.id = ?
        `)
        .get(matchedLessonId) as Record<string, unknown> | undefined;

      if (lessonRow) {
        matchedLessonTitle = String(lessonRow.title_ar);
        subjectName = String(lessonRow.subject_name);
        const sections = db
          .prepare('SELECT heading, content, page_number FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order ASC LIMIT 3')
          .all(matchedLessonId) as Array<{ heading: string; content: string; page_number: number }>;
        const defs = JSON.parse(String(lessonRow.definitions_json || '[]')) as Array<{ term: string; definition: string }>;
        const laws = JSON.parse(String(lessonRow.laws_json || '[]')) as Array<{ title: string; formula: string; explanation: string }>;
        const examples = JSON.parse(String(lessonRow.examples_json || '[]')) as Array<{ title: string; problem: string; solution: string }>;

        explanationLines.push(`📖 ملخص من المنهج الموثق — ${matchedLessonTitle} (${subjectName})`);
        for (const sec of sections) {
          explanationLines.push(`• ${sec.heading} (ص ${sec.page_number}): ${sec.content}`);
        }
        if (defs.length > 0) {
          explanationLines.push(`📌 تعريف أساسي — ${defs[0].term}: ${defs[0].definition}`);
        }
        if (laws.length > 0) {
          detectedFormula = laws[0].formula;
          explanationLines.push(`⚖️ قانون وعلاقة — ${laws[0].title}: ${laws[0].formula} (${laws[0].explanation})`);
        }
        if (examples.length > 0) {
          explanationLines.push(`✏️ مثال تطبيقي — ${examples[0].title}: ${examples[0].problem} ← الحل: ${examples[0].solution}`);
        }

        if (ranked.length === 0) {
          ranked = sections.map((s, i) => ({
            id: `sec_${i}`,
            sourceTitle: `${matchedLessonTitle} — ${String(lessonRow.source_book)}`,
            pageNumber: s.page_number,
            text: `${s.heading}: ${s.content}`,
            score: 1,
          }));
        }
      }
    }

    if (explanationLines.length === 0 && ranked.length > 0) {
      explanationLines = ranked.map(
        (r) => `• ${r.sourceTitle}${r.pageNumber ? ` (ص ${r.pageNumber})` : ''}: ${r.text}`
      );
    }

    const citations: GroundedCitation[] = ranked.map((r) => ({
      sourceTitle: r.sourceTitle,
      pageNumber: r.pageNumber,
      snippet: r.text,
    }));

    const found = explanationLines.length > 0;
    const explanationText = found
      ? explanationLines.join('\n\n')
      : `لم نجد درسًا مطابقًا لـ "${q}" في نصوص المناهج الموثقة الحالية. يمكنك فتح قسم "المناهج والدروس" لاستعراض الدروس المتاحة أو رفع ملف PDF الخاص بك.`;

    const visualAid = buildVisualExplanationSpec({
      text: explanationText,
      query: q,
      subjectName,
      lessonTitle: matchedLessonTitle || q,
      citations,
      formula: detectedFormula,
    });

    res.json({
      isAiGenerated: false,
      found,
      disclaimer:
        'محتوى مستخرج مباشرة من نصوص المنهج الموثقة وملفاتك المحفوظة مع البطاقة المصوّرة (بدون استدعاء الذكاء الاصطناعي حاليًا).',
      matchedLessonTitle,
      subjectName,
      explanationText,
      citations,
      visualAid,
    });
  });

  // Smart Tutor Chat & History
  router.get('/ai/conversations', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM tutor_messages WHERE user_id = ? ORDER BY created_at ASC LIMIT 80')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      messages: rows.map((r) => {
        const content = String(r.content);
        const citations = r.citations_json ? (JSON.parse(String(r.citations_json)) as GroundedCitation[]) : undefined;
        const isAssistant = r.role === 'assistant';
        return {
          id: String(r.id),
          role: isAssistant ? 'assistant' : 'user',
          content,
          mode: r.mode ? String(r.mode) : undefined,
          citations,
          modelUsed: r.model_used ? String(r.model_used) : undefined,
          visualAid: isAssistant
            ? buildVisualExplanationSpec({ text: content, citations })
            : undefined,
          createdAt: String(r.created_at),
        };
      }),
    });
  });

  router.delete('/ai/conversations', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM tutor_messages WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  router.post('/ai/chat', requireAuth, rateLimit(30, 60_000), async (req: AuthedRequest, res) => {
    const question = String(req.body?.question || '').trim();
    const mode = (String(req.body?.mode || 'detailed') as ExplanationMode);
    const language = req.body?.language === 'en' ? 'en' : 'ar';
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : undefined;
    const documentId = req.body?.documentId ? String(req.body.documentId) : undefined;

    if (question.length < 2) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك أو اسم الدرس المطلوب شرحه.' });
      return;
    }

    try {
      // Build RAG search corpus from grounded curriculum + user's uploaded documents
      const curriculumChunks = getAllGroundedCurriculumChunks();
      const docChunksRows = db
        .prepare(`
          SELECT dc.id, dc.document_id, dc.page_number, dc.text, d.file_name
          FROM document_chunks dc
          JOIN documents d ON d.id = dc.document_id
          WHERE d.user_id = ?
        `)
        .all(req.user!.id) as Array<{
        id: string;
        document_id: string;
        page_number: number;
        text: string;
        file_name: string;
      }>;

      const searchable = [
        ...curriculumChunks
          .filter((c) => !lessonId || c.lessonId === lessonId)
          .map((c) => ({
            id: c.id,
            sourceTitle: c.sourceTitle,
            pageNumber: c.pageNumber,
            text: c.text,
          })),
        ...docChunksRows
          .filter((d) => !documentId || d.document_id === documentId)
          .map((d) => ({
            id: d.id,
            sourceTitle: `ملف: ${d.file_name}`,
            pageNumber: d.page_number,
            text: d.text,
          })),
      ];

      let ranked = searchGroundedChunks(question, searchable, 4);
      if (ranked.length === 0 && lessonId) {
        ranked = searchable.slice(0, 3).map((s) => ({ ...s, score: 1 }));
      }

      const citations: GroundedCitation[] = ranked.map((r) => ({
        sourceTitle: r.sourceTitle,
        pageNumber: r.pageNumber,
        snippet: r.text,
      }));

      const historyRows = db
        .prepare('SELECT role, content FROM tutor_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 6')
        .all(req.user!.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

      let subjectName: string | undefined;
      let lessonTitle: string | undefined;
      if (lessonId) {
        const info = getLessonContentText(lessonId);
        if (info) {
          subjectName = info.subjectName;
          lessonTitle = info.title;
        }
      }

      const result = await generateTutorReply({
        userId: req.user!.id,
        gradeName: req.user!.gradeName,
        subjectName,
        lessonTitle,
        mode,
        language,
        question,
        history: historyRows.reverse(),
        groundedChunks: citations,
      });

      const nowUser = new Date().toISOString();
      const userMsgId = `msg_${crypto.randomUUID()}`;
      const botMsgId = `msg_${crypto.randomUUID()}`;
      const nowBot = new Date(Date.now() + 5).toISOString();

      db.prepare(`
        INSERT INTO tutor_messages (id, user_id, lesson_id, role, content, mode, citations_json, model_used, created_at)
        VALUES (?, ?, ?, 'user', ?, ?, NULL, NULL, ?)
      `).run(userMsgId, req.user!.id, lessonId ?? null, question, mode, nowUser);

      db.prepare(`
        INSERT INTO tutor_messages (id, user_id, lesson_id, role, content, mode, citations_json, model_used, created_at)
        VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?, ?)
      `).run(
        botMsgId,
        req.user!.id,
        lessonId ?? null,
        result.answer,
        mode,
        JSON.stringify(citations),
        result.modelUsed,
        nowBot
      );

      res.json({
        userMessage: {
          id: userMsgId,
          role: 'user',
          content: question,
          mode,
          createdAt: nowUser,
        },
        assistantMessage: {
          id: botMsgId,
          role: 'assistant',
          content: result.answer,
          mode,
          citations,
          modelUsed: result.modelUsed,
          visualAid: result.visualAid,
          createdAt: nowBot,
        },
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Mind Map Engine
  router.get('/mindmaps', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM mind_maps WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      mindMaps: rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        sourceType: String(r.source_type),
        sourceId: r.source_id ? String(r.source_id) : undefined,
        root: JSON.parse(String(r.root_json)) as MindMapNodeData,
        links: r.links_json ? (JSON.parse(String(r.links_json)) as MindMapLink[]) : [],
        updatedAt: String(r.updated_at),
      })),
    });
  });

  router.post('/mindmaps', requireAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const root = req.body?.root as MindMapNodeData | undefined;
    const linksRaw = Array.isArray(req.body?.links) ? (req.body.links as MindMapLink[]) : [];
    const sourceType = ['lesson', 'document', 'topic'].includes(String(req.body?.sourceType))
      ? String(req.body.sourceType)
      : 'topic';
    const sourceId = req.body?.sourceId ? String(req.body.sourceId) : null;

    if (!title || !root || !root.label) {
      res.status(400).json({ error: 'بيانات الخريطة الذهنية غير مكتملة.' });
      return;
    }

    const links = validateMindMapLinks(root, linksRaw);
    const id = `map_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO mind_maps (id, user_id, title, source_type, source_id, root_json, links_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.user!.id, title, sourceType, sourceId, JSON.stringify(root), JSON.stringify(links), now);

    res.status(201).json({
      mindMap: { id, title, sourceType, sourceId, root, links, updatedAt: now },
    });
  });

  router.put('/mindmaps/:id', requireAuth, (req: AuthedRequest, res) => {
    const mapId = String(req.params.id);
    const existing = db
      .prepare('SELECT id FROM mind_maps WHERE id = ? AND user_id = ?')
      .get(mapId, req.user!.id);
    if (!existing) {
      res.status(404).json({ error: 'الخريطة الذهنية غير موجودة.' });
      return;
    }

    const title = String(req.body?.title || '').trim();
    const root = req.body?.root as MindMapNodeData | undefined;
    const linksRaw = Array.isArray(req.body?.links) ? (req.body.links as MindMapLink[]) : [];
    if (!title || !root) {
      res.status(400).json({ error: 'العنوان وبنية الخريطة مطلوبان.' });
      return;
    }

    const links = validateMindMapLinks(root, linksRaw);
    const now = new Date().toISOString();
    db.prepare('UPDATE mind_maps SET title = ?, root_json = ?, links_json = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
      title,
      JSON.stringify(root),
      JSON.stringify(links),
      now,
      mapId,
      req.user!.id
    );

    res.json({ ok: true, links, updatedAt: now });
  });

  router.delete('/mindmaps/:id', requireAuth, (req: AuthedRequest, res) => {
    const mapId = String(req.params.id);
    db.prepare('DELETE FROM mind_maps WHERE id = ? AND user_id = ?').run(mapId, req.user!.id);
    res.json({ ok: true });
  });

  router.post('/ai/mindmap', requireAuth, rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : undefined;
    const documentId = req.body?.documentId ? String(req.body.documentId) : undefined;
    const topicInput = String(req.body?.topic || '').trim();
    const detailLevel = (['simpler', 'standard', 'detailed'].includes(String(req.body?.detailLevel))
      ? String(req.body.detailLevel)
      : 'standard') as 'simpler' | 'standard' | 'detailed';
    const language = req.body?.language === 'en' ? 'en' : 'ar';

    let topicTitle = topicInput;
    let sourceContent = topicInput;
    let sourceType: 'lesson' | 'document' | 'topic' = 'topic';
    let sourceId: string | null = null;

    if (lessonId) {
      const info = getLessonContentText(lessonId);
      if (info) {
        topicTitle = info.title;
        sourceContent = info.content;
        sourceType = 'lesson';
        sourceId = lessonId;
      }
    } else if (documentId) {
      const doc = db
        .prepare('SELECT file_name FROM documents WHERE id = ? AND user_id = ?')
        .get(documentId, req.user!.id) as { file_name: string } | undefined;
      if (doc) {
        const pages = db
          .prepare('SELECT page_number, text FROM document_pages WHERE document_id = ? ORDER BY page_number ASC LIMIT 8')
          .all(documentId) as Array<{ page_number: number; text: string }>;
        topicTitle = doc.file_name;
        sourceContent = pages.map((p) => `[ص ${p.page_number}] ${p.text}`).join('\n');
        sourceType = 'document';
        sourceId = documentId;
      }
    }

    if (!topicTitle) {
      res.status(400).json({ error: 'يرجى تحديد درس أو ملف أو كتابة موضوع لإنشاء الخريطة الذهنية.' });
      return;
    }

    try {
      const root = await generateMindMapStructure({
        userId: req.user!.id,
        topicTitle,
        sourceContent,
        detailLevel,
        language,
      });

      const id = `map_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO mind_maps (id, user_id, title, source_type, source_id, root_json, links_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, '[]', ?)
      `).run(id, req.user!.id, topicTitle, sourceType, sourceId, JSON.stringify(root), now);

      res.json({
        mindMap: { id, title: topicTitle, sourceType, sourceId: sourceId ?? undefined, root, links: [], updatedAt: now },
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Live AI Classroom (Dual-Teacher Dialogue + Interruption + TTS)
  router.post('/ai/classroom/generate', requireAuth, rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : undefined;
    const topicInput = String(req.body?.topic || '').trim();
    const durationMode = (['short', 'medium', 'deep'].includes(String(req.body?.durationMode))
      ? String(req.body.durationMode)
      : 'medium') as 'short' | 'medium' | 'deep';
    const teacherAName = String(req.body?.teacherAName || 'أ. طارق').trim();
    const teacherBName = String(req.body?.teacherBName || 'أ. سلمى').trim();

    let topic = topicInput;
    let sourceContent = topicInput;

    if (lessonId) {
      const info = getLessonContentText(lessonId);
      if (info) {
        topic = `${info.subjectName}: ${info.title}`;
        sourceContent = info.content;
      }
    }

    if (!topic) {
      res.status(400).json({ error: 'يرجى اختيار درس أو كتابة موضوع الحصة الصوتية.' });
      return;
    }

    try {
      const turns = await generateClassroomDialogue({
        userId: req.user!.id,
        topic,
        sourceContent,
        durationMode,
        teacherAName,
        teacherBName,
      });
      res.json({ topic, turns });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/ai/classroom/interrupt', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const topic = String(req.body?.topic || '').trim();
    const studentPrompt = String(req.body?.studentPrompt || '').trim();
    const recentTurns = Array.isArray(req.body?.recentTurns) ? req.body.recentTurns : [];
    const teacherAName = String(req.body?.teacherAName || 'أ. طارق').trim();
    const teacherBName = String(req.body?.teacherBName || 'أ. سلمى').trim();

    if (!topic || !studentPrompt) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك أو طلبك للمدرسين.' });
      return;
    }

    try {
      const replyTurns = await generateClassroomInterruptionReply({
        userId: req.user!.id,
        topic,
        recentTurns,
        studentPrompt,
        teacherAName,
        teacherBName,
      });
      res.json({ turns: replyTurns });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/ai/classroom/continue', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const topic = String(req.body?.topic || '').trim();
    const recentTurns = Array.isArray(req.body?.recentTurns) ? req.body.recentTurns : [];
    const teacherAName = String(req.body?.teacherAName || 'أ. طارق').trim();
    const teacherBName = String(req.body?.teacherBName || 'أ. سلمى').trim();

    if (!topic) {
      res.status(400).json({ error: 'موضوع الحصة مطلوب لمتابعة الحوار.' });
      return;
    }

    try {
      const nextTurns = await generateClassroomContinuation({
        userId: req.user!.id,
        topic,
        recentTurns,
        teacherAName,
        teacherBName,
      });
      res.json({ turns: nextTurns });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/ai/classroom/save', requireAuth, async (req: AuthedRequest, res) => {
    const topic = String(req.body?.topic || '').trim();
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : null;
    const turns = Array.isArray(req.body?.turns) ? (req.body.turns as ClassroomTurn[]) : [];

    if (!topic || turns.length === 0) {
      res.status(400).json({ error: 'لا توجد فقرات حوار لحفظ الحصة.' });
      return;
    }

    const summary = await summarizeClassroomSession({
      userId: req.user!.id,
      topic,
      turns,
    });

    const sessionId = `vs_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO voice_sessions (id, user_id, lesson_id, topic, summary, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(sessionId, req.user!.id, lessonId, topic, summary, now, now);

    const insertTurn = db.prepare(`
      INSERT INTO voice_transcripts (id, session_id, speaker, speaker_name, text, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    turns.forEach((turn, idx) => {
      insertTurn.run(
        `vt_${crypto.randomUUID()}`,
        sessionId,
        turn.speaker,
        turn.speakerName,
        turn.text,
        idx,
        now
      );
    });

    res.status(201).json({
      session: {
        id: sessionId,
        topic,
        lessonId: lessonId ?? undefined,
        summary,
        turns,
        createdAt: now,
        updatedAt: now,
      },
    });
  });

  router.get('/ai/classroom/sessions', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM voice_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    const getTurns = db.prepare(
      'SELECT id, speaker, speaker_name, text FROM voice_transcripts WHERE session_id = ? ORDER BY sort_order ASC'
    );

    const sessions = rows.map((r) => {
      const turnRows = getTurns.all(String(r.id)) as Array<{
        id: string;
        speaker: 'teacher_a' | 'teacher_b' | 'student';
        speaker_name: string;
        text: string;
      }>;
      return {
        id: String(r.id),
        topic: String(r.topic),
        lessonId: r.lesson_id ? String(r.lesson_id) : undefined,
        summary: String(r.summary || ''),
        turns: turnRows.map((t) => ({
          id: t.id,
          speaker: t.speaker,
          speakerName: t.speaker_name,
          text: t.text,
        })),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      };
    });

    res.json({ sessions });
  });

  router.post('/ai/transcribe', requireAuth, rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
    const audioBase64 = String(req.body?.audioBase64 || '').trim();
    const mimeType = String(req.body?.mimeType || 'audio/webm').trim();
    if (!audioBase64 || audioBase64.length > 6_000_000) {
      res.status(400).json({ error: 'التسجيل الصوتي غير صالح أو يتجاوز الحجم المسموح.' });
      return;
    }

    try {
      const result = await transcribeStudentSpeech({
        userId: req.user!.id,
        audioBase64,
        mimeType,
      });
      res.json(result);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/ai/tts', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const mode = req.body?.mode === 'dual' ? 'dual' : 'single';
    const text = String(req.body?.text || '').trim();
    const voiceName = String(req.body?.voiceName || 'Puck');
    const turns = Array.isArray(req.body?.turns) ? req.body.turns : undefined;

    if (mode === 'single' && !text) {
      res.status(400).json({ error: 'النص مطلوب لتوليد الصوت.' });
      return;
    }

    try {
      const audio = await generateSpeechAudio({
        userId: req.user!.id,
        mode,
        text,
        voiceName,
        turns,
      });
      res.json(audio);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Document Intelligence (PDF / TXT Upload & Analysis)
  router.get('/documents', requireAuth, (req: AuthedRequest, res) => {
      const rows = db
      .prepare('SELECT * FROM documents WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      documents: rows.map((r) => ({
        id: String(r.id),
        fileName: String(r.file_name),
        fileType: String(r.file_type),
        fileSizeBytes: Number(r.file_size_bytes),
        pageCount: Number(r.page_count),
        ocrUsed: Boolean(r.ocr_used),
        status: String(r.status),
        analysis: r.analysis_json ? JSON.parse(String(r.analysis_json)) : null,
        createdAt: String(r.created_at),
      })),
    });
  });

  router.post('/documents/upload', requireAuth, rateLimit(12, 60_000), upload.single('file'), async (req: AuthedRequest, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'يرجى اختيار ملف PDF أو TXT لرفعه.' });
      return;
    }

    const originalName = pathSafeFileName(file.originalname);
    const lower = originalName.toLowerCase();
    const isPdf = lower.endsWith('.pdf');
    const isTxt = lower.endsWith('.txt');
    const forceOcr = req.body?.enableOcr === 'true';

    if (!isPdf && !isTxt) {
      res.status(400).json({ error: 'الأنواع المدعومة حاليًا هي ملفات PDF و TXT فقط.' });
      return;
    }

    if (isPdf && file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(400).json({ error: 'الملف المرفوع ليس ملف PDF صالحًا أو قد يكون تالفًا.' });
      return;
    }

    try {
      let pages: Array<{ pageNumber: number; text: string }> = [];
      let ocrUsed = false;

      if (isPdf) {
        const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
        const extracted = await extractText(pdf, { mergePages: false });
        const pageTexts = Array.isArray(extracted.text) ? extracted.text : [String(extracted.text || '')];
        pages = pageTexts.map((txt, idx) => ({
          pageNumber: idx + 1,
          text: String(txt || '').trim(),
        }));

        const totalExtractedChars = pages.reduce((acc, p) => acc + p.text.length, 0);
        if ((totalExtractedChars < 30 || forceOcr) && process.env.GEMINI_API_KEY?.trim() && file.size <= 12 * 1024 * 1024) {
          try {
            const ocrPages = await extractPdfPagesViaOcr({
              userId: req.user!.id,
              pdfBuffer: file.buffer,
              fileName: originalName,
            });
            if (ocrPages.length > 0) {
              pages = ocrPages;
              ocrUsed = true;
            }
          } catch {
            // Keep original extracted pages if OCR fails
          }
        }
      } else {
        const rawText = file.buffer.toString('utf8').trim();
        // Split text files into ~1800-char virtual pages for page-range navigation
        const chunkSize = 1800;
        for (let i = 0, pageNo = 1; i < rawText.length; i += chunkSize, pageNo++) {
          pages.push({
            pageNumber: pageNo,
            text: rawText.slice(i, i + chunkSize),
          });
        }
        if (pages.length === 0) {
          pages.push({ pageNumber: 1, text: '' });
        }
      }

      const nonEmptyPages = pages.filter((p) => p.text.length > 0);
      if (nonEmptyPages.length === 0) {
        res.status(422).json({
          error:
            'لم يتم العثور على نص قابل للاستخراج داخل هذا الملف حتى بعد محاولة القراءة الضوئية OCR.',
        });
        return;
      }

      const docId = `doc_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO documents (id, user_id, file_name, file_type, file_size_bytes, page_count, ocr_used, status, analysis_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'uploaded', NULL, ?)
      `).run(docId, req.user!.id, originalName, isPdf ? 'pdf' : 'txt', file.size, pages.length, ocrUsed ? 1 : 0, now);

      const insertPage = db.prepare(`
        INSERT INTO document_pages (id, document_id, page_number, text) VALUES (?, ?, ?, ?)
      `);
      for (const p of pages) {
        insertPage.run(`pg_${crypto.randomUUID()}`, docId, p.pageNumber, p.text);
      }

      const chunks = chunkDocumentPages(pages);
      const insertChunk = db.prepare(`
        INSERT INTO document_chunks (id, document_id, page_number, chunk_index, text) VALUES (?, ?, ?, ?, ?)
      `);
      for (const c of chunks) {
        insertChunk.run(`chk_${crypto.randomUUID()}`, docId, c.pageNumber, c.chunkIndex, c.text);
      }

      // Optional auto-analyze requested pages or first 10 pages
      const pageFrom = Math.max(1, Number(req.body?.pageFrom || 1));
      const pageTo = Math.min(pages.length, Number(req.body?.pageTo || Math.min(pages.length, 10)));
      const targetPages = pages.filter((p) => p.pageNumber >= pageFrom && p.pageNumber <= pageTo);
      const pagesRangeLabel = `من ص ${pageFrom} إلى ص ${pageTo}`;

      let analysis = null;
      let status: 'uploaded' | 'analyzed' = 'uploaded';
      try {
        analysis = await analyzeDocumentPages({
          userId: req.user!.id,
          fileName: originalName,
          totalPages: pages.length,
          pagesRangeLabel,
          pages: targetPages,
          ocrUsed,
        });
        status = 'analyzed';
        db.prepare('UPDATE documents SET status = ?, analysis_json = ? WHERE id = ?').run(
          status,
          JSON.stringify(analysis),
          docId
        );
      } catch {
        // Keep uploaded document stored cleanly even if AI analysis key is missing/unavailable
      }

      res.status(201).json({
        document: {
          id: docId,
          fileName: originalName,
          fileType: isPdf ? 'pdf' : 'txt',
          fileSizeBytes: file.size,
          pageCount: pages.length,
          ocrUsed,
          status,
          analysis,
          createdAt: now,
        },
      });
    } catch (err) {
      res.status(422).json({
        error: 'تعذر قراءة الملف المرفوع. تأكد من سلامة الملف وعدم تشفيره.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  router.post('/documents/:id/analyze', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const doc = db
      .prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
      .get(docId, req.user!.id) as Record<string, unknown> | undefined;
    if (!doc) {
      res.status(404).json({ error: 'الملف غير موجود.' });
      return;
    }

    const totalPages = Number(doc.page_count);
    const pageFrom = Math.max(1, Math.min(totalPages, Number(req.body?.pageFrom || 1)));
    const pageTo = Math.max(pageFrom, Math.min(totalPages, Number(req.body?.pageTo || totalPages)));

    const pages = db
      .prepare('SELECT page_number as pageNumber, text FROM document_pages WHERE document_id = ? AND page_number BETWEEN ? AND ? ORDER BY page_number ASC')
      .all(docId, pageFrom, pageTo) as Array<{ pageNumber: number; text: string }>;

    try {
      const analysis = await analyzeDocumentPages({
        userId: req.user!.id,
        fileName: String(doc.file_name),
        totalPages,
        pagesRangeLabel: `من ص ${pageFrom} إلى ص ${pageTo}`,
        pages,
      });

      db.prepare('UPDATE documents SET status = ?, analysis_json = ? WHERE id = ?').run(
        'analyzed',
        JSON.stringify(analysis),
        docId
      );
      res.json({ analysis });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/documents/:id/ask', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const question = String(req.body?.question || '').trim();
    const pageNumber = req.body?.pageNumber ? Number(req.body.pageNumber) : undefined;

    const doc = db
      .prepare('SELECT file_name FROM documents WHERE id = ? AND user_id = ?')
      .get(docId, req.user!.id) as { file_name: string } | undefined;
    if (!doc) {
      res.status(404).json({ error: 'الملف غير موجود.' });
      return;
    }
    if (!question) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك حول الملف.' });
      return;
    }

    try {
      const pages = (
        pageNumber
          ? db.prepare('SELECT id, page_number, text FROM document_pages WHERE document_id = ? AND page_number = ?').all(docId, pageNumber)
          : db.prepare('SELECT id, page_number, text FROM document_chunks WHERE document_id = ?').all(docId)
      ) as Array<{ id: string; page_number: number; text: string }>;

      const searchable = pages.map((p) => ({
        id: p.id,
        sourceTitle: doc.file_name,
        pageNumber: p.page_number,
        text: p.text,
      }));

      let matched = searchGroundedChunks(question, searchable, 4);
      if (matched.length === 0) {
        matched = searchable.slice(0, 3).map((s) => ({ ...s, score: 1 }));
      }

      const citations: GroundedCitation[] = matched.map((m) => ({
        sourceTitle: m.sourceTitle,
        pageNumber: m.pageNumber,
        snippet: m.text,
      }));

      const reply = await generateTutorReply({
        userId: req.user!.id,
        gradeName: req.user!.gradeName,
        mode: 'detailed',
        language: 'ar',
        question,
        history: [],
        groundedChunks: citations,
      });

      res.json({ answer: reply.answer, citations, modelUsed: reply.modelUsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.delete('/documents/:id', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM documents WHERE id = ? AND user_id = ?').run(
      String(req.params.id),
      req.user!.id
    );
    res.json({ ok: true });
  });

  // Exam Center
  router.get('/exams', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM exams WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      exams: rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        subjectName: String(r.subject_name),
        lessonTitle: String(r.lesson_title),
        difficulty: String(r.difficulty),
        durationMinutes: Number(r.duration_minutes),
        questions: JSON.parse(String(r.questions_json)),
        studentAnswers: r.student_answers_json ? JSON.parse(String(r.student_answers_json)) : undefined,
        score: r.score !== null && r.score !== undefined ? Number(r.score) : undefined,
        total: r.total !== null && r.total !== undefined ? Number(r.total) : undefined,
        percentage: r.percentage !== null && r.percentage !== undefined ? Number(r.percentage) : undefined,
        weakTopics: r.weak_topics_json ? JSON.parse(String(r.weak_topics_json)) : undefined,
        submittedAt: r.submitted_at ? String(r.submitted_at) : undefined,
      })),
    });
  });

  router.post('/ai/quiz', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : undefined;
    const documentId = req.body?.documentId ? String(req.body.documentId) : undefined;
    const subjectNameInput = String(req.body?.subjectName || 'مادة عامة').trim();
    const lessonTitleInput = String(req.body?.lessonTitle || '').trim();
    const difficulty = String(req.body?.difficulty || 'متوسط');
    const count = Math.max(2, Math.min(15, Number(req.body?.count || 5)));
    const durationMinutes = Math.max(5, Math.min(120, Number(req.body?.durationMinutes || 15)));
    const questionTypes = Array.isArray(req.body?.questionTypes) && req.body.questionTypes.length > 0
      ? req.body.questionTypes.map(String)
      : ['اختيار من متعدد', 'صح وخطأ'];

    let subjectName = subjectNameInput;
    let lessonTitle = lessonTitleInput;
    let sourceContent = lessonTitleInput;

    if (lessonId) {
      const info = getLessonContentText(lessonId);
      if (info) {
        subjectName = info.subjectName;
        lessonTitle = info.title;
        sourceContent = info.content;
      }
    } else if (documentId) {
      const doc = db
        .prepare('SELECT file_name FROM documents WHERE id = ? AND user_id = ?')
        .get(documentId, req.user!.id) as { file_name: string } | undefined;
      if (doc) {
        const pages = db
          .prepare('SELECT page_number, text FROM document_pages WHERE document_id = ? ORDER BY page_number ASC LIMIT 8')
          .all(documentId) as Array<{ page_number: number; text: string }>;
        lessonTitle = doc.file_name;
        sourceContent = pages.map((p) => `[ص ${p.page_number}] ${p.text}`).join('\n');
      }
    }

    if (!lessonTitle) {
      res.status(400).json({ error: 'يرجى تحديد الدرس أو كتابة موضوع الامتحان.' });
      return;
    }

    try {
      const questions = await generateExamQuestions({
        userId: req.user!.id,
        subjectName,
        lessonTitle,
        sourceContent,
        difficulty,
        count,
        questionTypes,
      });

      const examId = `exm_${crypto.randomUUID()}`;
      const title = `اختبار: ${lessonTitle}`;
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO exams (id, user_id, title, subject_name, lesson_title, difficulty, duration_minutes, questions_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        examId,
        req.user!.id,
        title,
        subjectName,
        lessonTitle,
        difficulty,
        durationMinutes,
        JSON.stringify(questions),
        now
      );

      res.status(201).json({
        exam: {
          id: examId,
          title,
          subjectName,
          lessonTitle,
          difficulty,
          durationMinutes,
          questions,
        },
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/exams/:id/submit', requireAuth, (req: AuthedRequest, res) => {
    const examId = String(req.params.id);
    const row = db
      .prepare('SELECT * FROM exams WHERE id = ? AND user_id = ?')
      .get(examId, req.user!.id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'الامتحان غير موجود.' });
      return;
    }

    const questions = JSON.parse(String(row.questions_json));
    const answers = (req.body?.answers && typeof req.body.answers === 'object') ? req.body.answers : {};
    const graded = gradeExamSubmission(questions, answers);
    const submittedAt = new Date().toISOString();

    db.prepare(`
      UPDATE exams
      SET student_answers_json = ?, score = ?, total = ?, percentage = ?, weak_topics_json = ?, submitted_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      JSON.stringify(answers),
      graded.score,
      graded.total,
      graded.percentage,
      JSON.stringify(graded.weakTopics),
      submittedAt,
      examId,
      req.user!.id
    );

    res.json({
      result: {
        ...graded,
        submittedAt,
      },
    });
  });

  // Smart Revision & Spaced Repetition
  router.get('/revision', requireAuth, (req: AuthedRequest, res) => {
    const cards = db
      .prepare('SELECT * FROM revision_cards WHERE user_id = ? ORDER BY next_review_at ASC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      cards: cards.map((c) => ({
        id: String(c.id),
        subjectName: String(c.subject_name),
        lessonTitle: String(c.lesson_title),
        front: String(c.front),
        back: String(c.back),
        cardType: String(c.card_type),
        intervalDays: Number(c.interval_days),
        easeFactor: Number(c.ease_factor),
        repetitions: Number(c.repetitions),
        nextReviewAt: String(c.next_review_at),
      })),
    });
  });

  router.post('/revision/generate', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : undefined;
    const topicInput = String(req.body?.topic || '').trim();
    const revisionType = (['short', 'detailed', 'night_before', 'flashcards'].includes(String(req.body?.revisionType))
      ? String(req.body.revisionType)
      : 'short') as 'short' | 'detailed' | 'night_before' | 'flashcards';

    let subjectName = String(req.body?.subjectName || 'مراجعة عامة');
    let lessonTitle = topicInput;
    let sourceContent = topicInput;

    if (lessonId) {
      const info = getLessonContentText(lessonId);
      if (info) {
        subjectName = info.subjectName;
        lessonTitle = info.title;
        sourceContent = info.content;
      }
    }

    if (!lessonTitle) {
      res.status(400).json({ error: 'يرجى تحديد الدرس أو كتابة موضوع المراجعة.' });
      return;
    }

    try {
      const bundle = await generateRevisionBundle({
        userId: req.user!.id,
        subjectName,
        lessonTitle,
        sourceContent,
        revisionType,
      });

      const now = new Date().toISOString();
      const insertCard = db.prepare(`
        INSERT INTO revision_cards (
          id, user_id, subject_name, lesson_title, front, back, card_type,
          interval_days, ease_factor, repetitions, next_review_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 2.5, 0, ?)
      `);

      const savedCards = bundle.cards.map((c) => {
        const id = `card_${crypto.randomUUID()}`;
        insertCard.run(id, req.user!.id, subjectName, lessonTitle, c.front, c.back, c.cardType, now);
        return {
          id,
          subjectName,
          lessonTitle,
          front: c.front,
          back: c.back,
          cardType: c.cardType,
          intervalDays: 1,
          easeFactor: 2.5,
          repetitions: 0,
          nextReviewAt: now,
        };
      });

      res.json({
        summaryMarkdown: bundle.summaryMarkdown,
        keyPoints: bundle.keyPoints,
        cards: savedCards,
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/revision/cards/:id/review', requireAuth, (req: AuthedRequest, res) => {
    const cardId = String(req.params.id);
    const quality = Number(req.body?.quality);
    if (![1, 2, 3, 4].includes(quality)) {
      res.status(400).json({ error: 'تقييم المراجعة يجب أن يكون من 1 إلى 4.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM revision_cards WHERE id = ? AND user_id = ?')
      .get(cardId, req.user!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'البطاقة غير موجودة.' });
      return;
    }

    const next = calculateNextReview(
      {
        intervalDays: Number(row.interval_days),
        easeFactor: Number(row.ease_factor),
        repetitions: Number(row.repetitions),
      },
      quality as 1 | 2 | 3 | 4
    );

    db.prepare(`
      UPDATE revision_cards
      SET interval_days = ?, ease_factor = ?, repetitions = ?, next_review_at = ?
      WHERE id = ? AND user_id = ?
    `).run(next.intervalDays, next.easeFactor, next.repetitions, next.nextReviewAt, cardId, req.user!.id);

    res.json({ ok: true, ...next });
  });

  // Study Plans
  router.get('/study-plans', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM study_plans WHERE user_id = ? ORDER BY scheduled_date ASC')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({
      plans: rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        subjectName: String(r.subject_name),
        scheduledDate: String(r.scheduled_date),
        durationMinutes: Number(r.duration_minutes),
        completed: Boolean(r.completed),
        priority: String(r.priority),
      })),
    });
  });

  router.post('/study-plans', requireAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const subjectName = String(req.body?.subjectName || 'مادة عامة').trim();
    const scheduledDate = String(req.body?.scheduledDate || new Date().toISOString().slice(0, 10));
    const durationMinutes = Math.max(10, Math.min(300, Number(req.body?.durationMinutes || 30)));
    const priority = ['high', 'medium', 'normal'].includes(String(req.body?.priority))
      ? String(req.body.priority)
      : 'medium';

    if (title.length < 2) {
      res.status(400).json({ error: 'يرجى كتابة عنوان مهمة المذاكرة.' });
      return;
    }

    const id = `plan_${crypto.randomUUID()}`;
    db.prepare(`
      INSERT INTO study_plans (id, user_id, title, subject_name, scheduled_date, duration_minutes, completed, priority)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `).run(id, req.user!.id, title, subjectName, scheduledDate, durationMinutes, priority);

    res.status(201).json({
      plan: { id, title, subjectName, scheduledDate, durationMinutes, completed: false, priority },
    });
  });

  router.patch('/study-plans/:id', requireAuth, (req: AuthedRequest, res) => {
    const planId = String(req.params.id);
    const completed = req.body?.completed ? 1 : 0;
    db.prepare('UPDATE study_plans SET completed = ? WHERE id = ? AND user_id = ?').run(
      completed,
      planId,
      req.user!.id
    );
    res.json({ ok: true, completed: Boolean(completed) });
  });

  router.delete('/study-plans/:id', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM study_plans WHERE id = ? AND user_id = ?').run(
      String(req.params.id),
      req.user!.id
    );
    res.json({ ok: true });
  });

  // Student Progress & Analytics
  router.get('/student/progress', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const totalLessons = Number((db.prepare('SELECT COUNT(*) as c FROM lessons').get() as { c: number }).c);
    const completedLessons = Number(
      (db.prepare('SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = ? AND completed = 1').get(userId) as { c: number }).c
    );
    const mindMapsCount = Number(
      (db.prepare('SELECT COUNT(*) as c FROM mind_maps WHERE user_id = ?').get(userId) as { c: number }).c
    );
    const docsCount = Number(
      (db.prepare('SELECT COUNT(*) as c FROM documents WHERE user_id = ?').get(userId) as { c: number }).c
    );
    const submittedExams = db
      .prepare('SELECT subject_name, percentage, weak_topics_json, submitted_at FROM exams WHERE user_id = ? AND submitted_at IS NOT NULL ORDER BY submitted_at DESC')
      .all(userId) as Array<{ subject_name: string; percentage: number; weak_topics_json: string | null; submitted_at: string }>;

    const avgExamScore =
      submittedExams.length > 0
        ? Math.round(submittedExams.reduce((acc, e) => acc + Number(e.percentage || 0), 0) / submittedExams.length)
        : 0;

    const weakCounts: Record<string, number> = {};
    for (const ex of submittedExams) {
      const topics = ex.weak_topics_json ? (JSON.parse(ex.weak_topics_json) as string[]) : [];
      for (const t of topics) {
        weakCounts[t] = (weakCounts[t] ?? 0) + 1;
      }
    }
    const weakTopics = Object.entries(weakCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([topic, count]) => ({ topic, count }));

    res.json({
      totalLessons,
      completedLessons,
      mindMapsCount,
      docsCount,
      examsTaken: submittedExams.length,
      avgExamScore,
      weakTopics,
      recentExams: submittedExams.slice(0, 5),
    });
  });

  // Student Memory Profile & Privacy Clear
  router.get('/student/memory', requireAuth, (req: AuthedRequest, res) => {
    const memory = getStudentMemoryProfile(req.user!.id);
    res.json({ memory });
  });

  router.delete('/student/memory', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM tutor_messages WHERE user_id = ?').run(req.user!.id);
    db.prepare('DELETE FROM voice_sessions WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true, memory: getStudentMemoryProfile(req.user!.id) });
  });

  // Notifications
  router.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({
      notifications: rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        body: String(r.body),
        isRead: Boolean(r.is_read),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.patch('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      String(req.params.id),
      req.user!.id
    );
    res.json({ ok: true });
  });

  // Admin Claim & Control Center
  router.get('/admin/status', requireAuth, (_req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const claimed = db.prepare("SELECT value FROM app_config WHERE key = 'admin_claimed_hash'").get() as
      | { value: string }
      | undefined;
    res.json({
      hasEnvPasscode,
      isClaimed: Boolean(claimed),
    });
  });

  router.post('/admin/claim', requireAuth, rateLimit(10, 60_000), (req: AuthedRequest, res) => {
    const passcode = String(req.body?.passcode || '').trim();
    if (passcode.length < 6) {
      res.status(400).json({ error: 'رمز المسؤول يجب ألا يقل عن 6 أحرف.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'رمز المسؤول غير صحيح.' });
        return;
      }
    } else {
      const existing = db.prepare("SELECT value FROM app_config WHERE key = 'admin_claimed_hash'").get() as
        | { value: string }
        | undefined;
      if (!existing) {
        db.prepare("INSERT INTO app_config (key, value) VALUES ('admin_claimed_hash', ?)").run(
          hashPassword(passcode)
        );
      } else if (!verifyPassword(passcode, existing.value)) {
        res.status(403).json({ error: 'رمز المسؤول غير صحيح.' });
        return;
      }
    }

    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user!.id);
    db.prepare(`
      INSERT INTO admin_audit_logs (id, actor_id, action, target, created_at)
      VALUES (?, ?, 'CLAIM_ADMIN_ROLE', ?, ?)
    `).run(`aud_${crypto.randomUUID()}`, req.user!.id, req.user!.email, new Date().toISOString());

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as Record<string, unknown>;
    res.json({ user: mapUserRow(updated) });
  });

  router.get('/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
    const health = await checkEngineHealth();
    const studentsCount = Number((db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c);
    const lessonsCount = Number((db.prepare('SELECT COUNT(*) as c FROM lessons').get() as { c: number }).c);
    const docsCount = Number((db.prepare('SELECT COUNT(*) as c FROM documents').get() as { c: number }).c);
    const usageLogs = db
      .prepare('SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 30')
      .all() as Array<Record<string, unknown>>;
    const auditLogs = db
      .prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 20')
      .all() as Array<Record<string, unknown>>;

    res.json({
      health,
      counts: { studentsCount, lessonsCount, docsCount },
      usageLogs,
      auditLogs,
    });
  });

  router.post('/admin/lessons', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const subjectId = String(req.body?.subjectId || '').trim();
    const unitTitleAr = String(req.body?.unitTitleAr || '').trim();
    const titleAr = String(req.body?.titleAr || '').trim();
    const sourceBook = String(req.body?.sourceBook || '').trim();
    const semester = String(req.body?.semester || 'الفصل الدراسي الأول والثاني').trim();
    const pageRange = String(req.body?.pageRange || 'ص 1 – 10').trim();
    const content = String(req.body?.content || '').trim();
    const difficulty = ['أساسي', 'متوسط', 'متقدم'].includes(String(req.body?.difficulty))
      ? String(req.body.difficulty)
      : 'متوسط';

    if (!subjectId || !unitTitleAr || !titleAr || !sourceBook || content.length < 20) {
      res.status(400).json({ error: 'يرجى استيفاء جميع حقول الدرس والمحتوى الموثق (20 حرفًا على الأقل).' });
      return;
    }

    const subjExists = db.prepare('SELECT id FROM subjects WHERE id = ?').get(subjectId);
    if (!subjExists) {
      res.status(404).json({ error: 'المادة المحددة غير موجودة.' });
      return;
    }

    const lessonId = `les_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO lessons (
        id, subject_id, semester, is_sample_reference, unit_title_ar, unit_title_en, title_ar, title_en,
        source_book, curriculum_year, page_range, difficulty,
        objectives_json, key_concepts_json, definitions_json, laws_json, examples_json,
        created_by, created_at
      ) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, '2025/2026', ?, ?, ?, '[]', '[]', '[]', '[]', ?, ?)
    `).run(
      lessonId,
      subjectId,
      semester,
      unitTitleAr,
      unitTitleAr,
      titleAr,
      titleAr,
      sourceBook,
      pageRange,
      difficulty,
      JSON.stringify([`فهم واستيعاب ${titleAr}`]),
      req.user!.id,
      now
    );

    db.prepare(`
      INSERT INTO lesson_sections (id, lesson_id, heading, content, page_number, sort_order)
      VALUES (?, ?, ?, ?, 1, 0)
    `).run(`sec_${crypto.randomUUID().slice(0, 8)}`, lessonId, titleAr, content);

    db.prepare(`
      INSERT INTO admin_audit_logs (id, actor_id, action, target, created_at)
      VALUES (?, ?, 'ADD_CURRICULUM_LESSON', ?, ?)
    `).run(`aud_${crypto.randomUUID()}`, req.user!.id, titleAr, now);

    res.status(201).json({ ok: true, lessonId });
  });

  router.put('/admin/lessons/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const lessonId = String(req.params.id);
    const existing = db.prepare('SELECT id FROM lessons WHERE id = ?').get(lessonId);
    if (!existing) {
      res.status(404).json({ error: 'الدرس غير موجود.' });
      return;
    }

    const titleAr = String(req.body?.titleAr || '').trim();
    const unitTitleAr = String(req.body?.unitTitleAr || '').trim();
    const sourceBook = String(req.body?.sourceBook || '').trim();
    const pageRange = String(req.body?.pageRange || 'ص 1 – 10').trim();
    const semester = String(req.body?.semester || 'الفصل الدراسي الأول والثاني').trim();
    const content = String(req.body?.content || '').trim();

    if (!titleAr || !unitTitleAr || !sourceBook) {
      res.status(400).json({ error: 'العنوان والوحدة والمرجع مطلوبون لتعديل الدرس.' });
      return;
    }

    db.prepare(`
      UPDATE lessons
      SET title_ar = ?, title_en = ?, unit_title_ar = ?, unit_title_en = ?,
          source_book = ?, page_range = ?, semester = ?, is_sample_reference = 0
      WHERE id = ?
    `).run(titleAr, titleAr, unitTitleAr, unitTitleAr, sourceBook, pageRange, semester, lessonId);

    if (content.length >= 20) {
      const firstSec = db
        .prepare('SELECT id FROM lesson_sections WHERE lesson_id = ? ORDER BY sort_order ASC LIMIT 1')
        .get(lessonId) as { id: string } | undefined;
      if (firstSec) {
        db.prepare('UPDATE lesson_sections SET heading = ?, content = ? WHERE id = ?').run(titleAr, content, firstSec.id);
      } else {
        db.prepare(`
          INSERT INTO lesson_sections (id, lesson_id, heading, content, page_number, sort_order)
          VALUES (?, ?, ?, ?, 1, 0)
        `).run(`sec_${crypto.randomUUID().slice(0, 8)}`, lessonId, titleAr, content);
      }
    }

    db.prepare(`
      INSERT INTO admin_audit_logs (id, actor_id, action, target, created_at)
      VALUES (?, ?, 'UPDATE_CURRICULUM_LESSON', ?, ?)
    `).run(`aud_${crypto.randomUUID()}`, req.user!.id, titleAr, new Date().toISOString());

    res.json({ ok: true, lessonId });
  });

  router.post('/admin/subjects', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const gradeId = String(req.body?.gradeId || '').trim();
    const nameAr = String(req.body?.nameAr || '').trim();
    const nameEn = String(req.body?.nameEn || nameAr).trim();
    const code = String(req.body?.code || 'SUBJ-NEW').trim().toUpperCase();

    if (!gradeId || nameAr.length < 2) {
      res.status(400).json({ error: 'يرجى تحديد الصف واسم المادة.' });
      return;
    }

    const gradeExists = db.prepare('SELECT id FROM grades WHERE id = ?').get(gradeId);
    if (!gradeExists) {
      res.status(404).json({ error: 'الصف الدراسي غير موجود.' });
      return;
    }

    const subjectId = `subj_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare('INSERT INTO subjects (id, grade_id, name_ar, name_en, code) VALUES (?, ?, ?, ?, ?)').run(
      subjectId,
      gradeId,
      nameAr,
      nameEn,
      code
    );

    db.prepare(`
      INSERT INTO admin_audit_logs (id, actor_id, action, target, created_at)
      VALUES (?, ?, 'ADD_CURRICULUM_SUBJECT', ?, ?)
    `).run(`aud_${crypto.randomUUID()}`, req.user!.id, `${nameAr} (${gradeId})`, new Date().toISOString());

    res.status(201).json({
      subject: { id: subjectId, gradeId, nameAr, nameEn, code, unitsCount: 0, lessonsCount: 0 },
    });
  });

  // Study Coach (مساعد المذاكرة)
  router.get('/ai/coach/messages', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM coach_messages WHERE user_id = ? ORDER BY created_at ASC LIMIT 60')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({
      messages: rows.map((r) => {
        const isAssistant = r.role === 'assistant';
        const content = String(r.content);
        const problemTag = r.problem_tag ? String(r.problem_tag) : undefined;
        return {
          id: String(r.id),
          role: isAssistant ? 'assistant' : 'user',
          problemTag,
          content,
          modelUsed: r.model_used ? String(r.model_used) : undefined,
          visualAid: isAssistant
            ? buildVisualExplanationSpec({
                text: content,
                lessonTitle: problemTag || 'خطة التغلب على صعوبات المذاكرة',
                isCoaching: true,
              })
            : undefined,
          createdAt: String(r.created_at),
        };
      }),
    });
  });

  router.delete('/ai/coach/messages', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM coach_messages WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  router.post('/ai/study-coach', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const message = String(req.body?.message || '').trim();
    const problemTag = req.body?.problemTag ? String(req.body.problemTag).trim() : undefined;
    const language = req.body?.language === 'en' ? 'en' : 'ar';

    if (message.length < 2) {
      res.status(400).json({ error: 'اكتب مشكلتك أو سؤالك عن المذاكرة ليرد عليك المساعد.' });
      return;
    }

    try {
      const historyRows = db
        .prepare('SELECT role, content FROM coach_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 6')
        .all(req.user!.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

      const reply = await generateStudyCoachReply({
        userId: req.user!.id,
        gradeName: req.user!.gradeName,
        problemTag,
        message,
        history: historyRows.reverse(),
        language,
      });

      const userMsgId = `cm_${crypto.randomUUID()}`;
      const botMsgId = `cm_${crypto.randomUUID()}`;
      const nowUser = new Date().toISOString();
      const nowBot = new Date(Date.now() + 5).toISOString();

      db.prepare(`
        INSERT INTO coach_messages (id, user_id, problem_tag, role, content, model_used, created_at)
        VALUES (?, ?, ?, 'user', ?, NULL, ?)
      `).run(userMsgId, req.user!.id, problemTag ?? null, message, nowUser);

      db.prepare(`
        INSERT INTO coach_messages (id, user_id, problem_tag, role, content, model_used, created_at)
        VALUES (?, ?, ?, 'assistant', ?, ?, ?)
      `).run(botMsgId, req.user!.id, problemTag ?? null, reply.answer, reply.modelUsed, nowBot);

      res.json({
        userMessage: {
          id: userMsgId,
          role: 'user',
          problemTag,
          content: message,
          createdAt: nowUser,
        },
        assistantMessage: {
          id: botMsgId,
          role: 'assistant',
          problemTag,
          content: reply.answer,
          modelUsed: reply.modelUsed,
          visualAid: reply.visualAid,
          createdAt: nowBot,
        },
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Memory Games Progress & Custom AI Deck
  router.get('/games/progress', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM game_scores WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      scores: rows.map((r) => ({
        id: String(r.id),
        subjectId: String(r.subject_id),
        subjectName: String(r.subject_name),
        gameMode: String(r.game_mode),
        score: Number(r.score),
        bestStreak: Number(r.best_streak),
        stars: Number(r.stars),
        accuracy: Number(r.accuracy),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.post('/games/score', requireAuth, (req: AuthedRequest, res) => {
    const subjectId = String(req.body?.subjectId || '').trim();
    const subjectName = String(req.body?.subjectName || 'مادة عامة').trim();
    const gameMode = ['match', 'blitz', 'cloze'].includes(String(req.body?.gameMode))
      ? String(req.body.gameMode)
      : 'match';
    const score = Math.max(0, Math.round(Number(req.body?.score || 0)));
    const bestStreak = Math.max(0, Math.round(Number(req.body?.bestStreak || 0)));
    const stars = Math.max(1, Math.min(3, Math.round(Number(req.body?.stars || 1))));
    const accuracy = Math.max(0, Math.min(100, Math.round(Number(req.body?.accuracy || 0))));

    if (!subjectId) {
      res.status(400).json({ error: 'معرف المادة مطلوب لحفظ النتيجة.' });
      return;
    }

    const id = `gs_${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO game_scores (id, user_id, subject_id, subject_name, game_mode, score, best_streak, stars, accuracy, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.user!.id, subjectId, subjectName, gameMode, score, bestStreak, stars, accuracy, createdAt);

    res.status(201).json({
      record: { id, subjectId, subjectName, gameMode, score, bestStreak, stars, accuracy, createdAt },
    });
  });

  router.post('/ai/game-deck', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const lessonId = req.body?.lessonId ? String(req.body.lessonId) : undefined;
    const subjectId = String(req.body?.subjectId || 'custom_subject');
    const subjectNameInput = String(req.body?.subjectName || 'مادة دراسية');
    const topicInput = String(req.body?.topic || '').trim();

    let subjectName = subjectNameInput;
    let lessonTitle = topicInput;
    let sourceContent = topicInput;

    if (lessonId) {
      const info = getLessonContentText(lessonId);
      if (info) {
        subjectName = info.subjectName;
        lessonTitle = info.title;
        sourceContent = info.content;
      }
    }

    if (!lessonTitle) {
      res.status(400).json({ error: 'اختر درسًا أو اكتب موضوعًا لتوليد بطاقات اللعبة.' });
      return;
    }

    try {
      const cards = await generateMemoryGameDeck({
        userId: req.user!.id,
        subjectId,
        subjectName,
        lessonTitle,
        sourceContent,
      });
      res.json({ cards });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Study Goals & Recitation (أهداف المذاكرة والتسميع)
  router.get('/study-goals/progress/:lessonKey', requireAuth, (req: AuthedRequest, res) => {
    const lessonKey = String(req.params.lessonKey || '').trim().slice(0, 120);
    if (!lessonKey) {
      res.status(400).json({ error: 'معرّف الدرس مطلوب.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM study_goal_progress WHERE user_id = ? AND lesson_key = ?')
      .get(req.user!.id, lessonKey) as Record<string, unknown> | undefined;

    const attempts = db
      .prepare('SELECT * FROM recitation_attempts WHERE user_id = ? AND lesson_key = ? ORDER BY created_at DESC LIMIT 12')
      .all(req.user!.id, lessonKey) as Array<Record<string, unknown>>;

    res.json({
      progress: row
        ? {
            lessonKey: String(row.lesson_key),
            checkedIds: JSON.parse(String(row.checked_ids_json || '[]')) as string[],
            recitedIds: JSON.parse(String(row.recited_ids_json || '[]')) as string[],
            lastScore: Number(row.last_score || 0),
            updatedAt: String(row.updated_at),
          }
        : {
            lessonKey,
            checkedIds: [],
            recitedIds: [],
            lastScore: 0,
            updatedAt: new Date().toISOString(),
          },
      attempts: attempts.map((a) => ({
        id: String(a.id),
        lessonKey: String(a.lesson_key),
        targetTitle: String(a.target_title),
        studentAnswer: String(a.student_answer),
        score: Number(a.score),
        passed: Boolean(a.passed),
        feedback: String(a.feedback),
        createdAt: String(a.created_at),
      })),
    });
  });

  router.put('/study-goals/progress/:lessonKey', requireAuth, (req: AuthedRequest, res) => {
    const lessonKey = String(req.params.lessonKey || '').trim().slice(0, 120);
    if (!lessonKey) {
      res.status(400).json({ error: 'معرّف الدرس مطلوب.' });
      return;
    }

    const checkedIds = Array.isArray(req.body?.checkedIds) ? req.body.checkedIds.map(String) : [];
    const recitedIds = Array.isArray(req.body?.recitedIds) ? req.body.recitedIds.map(String) : [];
    const lastScore = Math.max(0, Math.min(100, Math.round(Number(req.body?.lastScore || 0))));
    const updatedAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO study_goal_progress (user_id, lesson_key, checked_ids_json, recited_ids_json, last_score, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, lesson_key) DO UPDATE SET
        checked_ids_json = excluded.checked_ids_json,
        recited_ids_json = excluded.recited_ids_json,
        last_score = excluded.last_score,
        updated_at = excluded.updated_at
    `).run(req.user!.id, lessonKey, JSON.stringify(checkedIds), JSON.stringify(recitedIds), lastScore, updatedAt);

    res.json({
      progress: {
        lessonKey,
        checkedIds,
        recitedIds,
        lastScore,
        updatedAt,
      },
    });
  });

  router.post('/study-goals/recite', requireAuth, (req: AuthedRequest, res) => {
    const lessonKey = String(req.body?.lessonKey || '').trim().slice(0, 120);
    const itemId = String(req.body?.itemId || '').trim();
    const targetTitle = String(req.body?.targetTitle || '').trim();
    const expectedText = String(req.body?.expectedText || '').trim();
    const expectedFormula = req.body?.expectedFormula ? String(req.body.expectedFormula) : undefined;
    const studentAnswer = String(req.body?.studentAnswer || '').trim();

    if (!lessonKey || !targetTitle || !expectedText) {
      res.status(400).json({ error: 'يرجى تحديد العنصر المراد تسميعه أولًا.' });
      return;
    }

    const evaluation = evaluateRecitation({
      studentAnswer,
      expectedText,
      expectedFormula,
    });

    const attemptId = `rec_${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const feedback = `${evaluation.feedbackTitle} — ${evaluation.feedbackNote}`;

    db.prepare(`
      INSERT INTO recitation_attempts (id, user_id, lesson_key, target_title, student_answer, score, passed, feedback, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      attemptId,
      req.user!.id,
      lessonKey,
      targetTitle,
      studentAnswer,
      evaluation.score,
      evaluation.passed ? 1 : 0,
      feedback,
      createdAt
    );

    const existing = db
      .prepare('SELECT checked_ids_json, recited_ids_json FROM study_goal_progress WHERE user_id = ? AND lesson_key = ?')
      .get(req.user!.id, lessonKey) as { checked_ids_json: string; recited_ids_json: string } | undefined;

    const checkedIds = existing ? (JSON.parse(existing.checked_ids_json || '[]') as string[]) : [];
    const recitedSet = new Set(existing ? (JSON.parse(existing.recited_ids_json || '[]') as string[]) : []);
    if (evaluation.passed && itemId) {
      recitedSet.add(itemId);
    }
    const recitedIds = Array.from(recitedSet);

    db.prepare(`
      INSERT INTO study_goal_progress (user_id, lesson_key, checked_ids_json, recited_ids_json, last_score, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, lesson_key) DO UPDATE SET
        recited_ids_json = excluded.recited_ids_json,
        last_score = excluded.last_score,
        updated_at = excluded.updated_at
    `).run(req.user!.id, lessonKey, JSON.stringify(checkedIds), JSON.stringify(recitedIds), evaluation.score, createdAt);

    res.status(201).json({
      evaluation,
      attempt: {
        id: attemptId,
        lessonKey,
        targetTitle,
        studentAnswer,
        score: evaluation.score,
        passed: evaluation.passed,
        feedback,
        createdAt,
      },
      progress: {
        lessonKey,
        checkedIds,
        recitedIds,
        lastScore: evaluation.score,
        updatedAt: createdAt,
      },
    });
  });

  router.post('/ai/study-goals', requireAuth, rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
    const lessonTitle = String(req.body?.lessonTitle || '').trim();
    const subjectName = String(req.body?.subjectName || 'منهج الثانوية العامة').trim();

    if (lessonTitle.length < 2) {
      res.status(400).json({ error: 'اكتب اسم الدرس المطلوب استخراج أهدافه.' });
      return;
    }

    try {
      const goals = await generateCustomLessonGoals({
        userId: req.user!.id,
        gradeName: req.user!.gradeName,
        subjectName,
        lessonTitle,
      });
      res.json({ goals });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  router.post('/ai/recite-check', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const lessonKey = String(req.body?.lessonKey || '').trim().slice(0, 120);
    const itemId = String(req.body?.itemId || '').trim();
    const targetTitle = String(req.body?.targetTitle || '').trim();
    const expectedText = String(req.body?.expectedText || '').trim();
    const expectedFormula = req.body?.expectedFormula ? String(req.body.expectedFormula) : undefined;
    const studentAnswer = String(req.body?.studentAnswer || '').trim();

    if (!lessonKey || !targetTitle || !expectedText || studentAnswer.length < 2) {
      res.status(400).json({ error: 'يرجى كتابة إجابتك أولًا لتصحيح التسميع.' });
      return;
    }

    try {
      const evaluation = await evaluateRecitationWithAi({
        userId: req.user!.id,
        targetTitle,
        expectedText,
        expectedFormula,
        studentAnswer,
      });

      const attemptId = `rec_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      const feedback = `${evaluation.feedbackTitle} — ${evaluation.feedbackNote}`;

      db.prepare(`
        INSERT INTO recitation_attempts (id, user_id, lesson_key, target_title, student_answer, score, passed, feedback, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        attemptId,
        req.user!.id,
        lessonKey,
        targetTitle,
        studentAnswer,
        evaluation.score,
        evaluation.passed ? 1 : 0,
        feedback,
        createdAt
      );

      const existing = db
        .prepare('SELECT checked_ids_json, recited_ids_json FROM study_goal_progress WHERE user_id = ? AND lesson_key = ?')
        .get(req.user!.id, lessonKey) as { checked_ids_json: string; recited_ids_json: string } | undefined;

      const checkedIds = existing ? (JSON.parse(existing.checked_ids_json || '[]') as string[]) : [];
      const recitedSet = new Set(existing ? (JSON.parse(existing.recited_ids_json || '[]') as string[]) : []);
      if (evaluation.passed && itemId) {
        recitedSet.add(itemId);
      }
      const recitedIds = Array.from(recitedSet);

      db.prepare(`
        INSERT INTO study_goal_progress (user_id, lesson_key, checked_ids_json, recited_ids_json, last_score, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, lesson_key) DO UPDATE SET
          recited_ids_json = excluded.recited_ids_json,
          last_score = excluded.last_score,
          updated_at = excluded.updated_at
      `).run(req.user!.id, lessonKey, JSON.stringify(checkedIds), JSON.stringify(recitedIds), evaluation.score, createdAt);

      res.json({
        evaluation,
        attempt: {
          id: attemptId,
          lessonKey,
          targetTitle,
          studentAnswer,
          score: evaluation.score,
          passed: evaluation.passed,
          feedback,
          createdAt,
        },
        progress: {
          lessonKey,
          checkedIds,
          recitedIds,
          lastScore: evaluation.score,
          updatedAt: createdAt,
        },
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  return router;
}

function pathSafeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '_').slice(0, 120) || 'document.pdf';
}
