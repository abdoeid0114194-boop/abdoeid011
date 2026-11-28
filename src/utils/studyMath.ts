import type { ExamQuestion, LessonSummary, MindMapLink, MindMapNodeData, StudentMemoryProfile } from '../types';

export function normalizeArabicText(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface PageTextInput {
  pageNumber: number;
  text: string;
}

export interface TextChunk {
  pageNumber: number;
  chunkIndex: number;
  text: string;
}

export function chunkDocumentPages(
  pages: PageTextInput[],
  maxChars = 900
): TextChunk[] {
  const chunks: TextChunk[] = [];
  for (const page of pages) {
    const clean = page.text.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    let cursor = 0;
    let idx = 0;
    while (cursor < clean.length) {
      let end = Math.min(cursor + maxChars, clean.length);
      if (end < clean.length) {
        const lastSpace = clean.lastIndexOf(' ', end);
        if (lastSpace > cursor + Math.floor(maxChars * 0.5)) {
          end = lastSpace;
        }
      }
      const slice = clean.slice(cursor, end).trim();
      if (slice) {
        chunks.push({
          pageNumber: page.pageNumber,
          chunkIndex: idx++,
          text: slice,
        });
      }
      cursor = end;
    }
  }
  return chunks;
}

export interface SearchableChunk {
  id: string;
  sourceTitle: string;
  pageNumber?: number;
  text: string;
}

export interface RankedChunk extends SearchableChunk {
  score: number;
}

export function searchGroundedChunks(
  query: string,
  chunks: SearchableChunk[],
  topK = 4
): RankedChunk[] {
  const normalizedQuery = normalizeArabicText(query);
  const tokens = normalizedQuery
    .split(' ')
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored: RankedChunk[] = [];
  for (const chunk of chunks) {
    const normalizedBody = normalizeArabicText(`${chunk.sourceTitle} ${chunk.text}`);
    let score = 0;
    for (const token of tokens) {
      if (normalizedBody.includes(token)) {
        score += 1;
        // Extra weight for title match
        if (normalizeArabicText(chunk.sourceTitle).includes(token)) {
          score += 0.5;
        }
      }
    }
    if (normalizedQuery.length > 4 && normalizedBody.includes(normalizedQuery)) {
      score += 2.5;
    }
    if (score > 0) {
      scored.push({ ...chunk, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

export interface ExamGradeResult {
  score: number;
  total: number;
  percentage: number;
  weakTopics: string[];
  details: Array<{
    questionId: string;
    correct: boolean;
    studentAnswer: string;
    correctAnswer: string;
  }>;
}

export function gradeExamSubmission(
  questions: ExamQuestion[],
  answers: Record<string, string>
): ExamGradeResult {
  let score = 0;
  const topicErrors: Record<string, number> = {};
  const details: ExamGradeResult['details'] = [];

  for (const q of questions) {
    const rawStudent = (answers[q.id] ?? '').trim();
    const normStudent = normalizeArabicText(rawStudent);
    const normCorrect = normalizeArabicText(q.correctAnswer);

    let isCorrect = false;
    if (q.type === 'essay') {
      // Essay credit if non-empty and shares at least one meaningful keyword from expected answer
      const keywords = normCorrect.split(' ').filter((w) => w.length >= 3);
      const matched = keywords.filter((kw) => normStudent.includes(kw));
      isCorrect = normStudent.length >= 8 && (keywords.length === 0 || matched.length >= Math.max(1, Math.floor(keywords.length * 0.35)));
    } else {
      isCorrect = normStudent.length > 0 && normStudent === normCorrect;
    }

    if (isCorrect) {
      score += 1;
    } else {
      topicErrors[q.topic] = (topicErrors[q.topic] ?? 0) + 1;
    }

    details.push({
      questionId: q.id,
      correct: isCorrect,
      studentAnswer: rawStudent,
      correctAnswer: q.correctAnswer,
    });
  }

  const total = questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const weakTopics = Object.entries(topicErrors)
    .sort((a, b) => b[1] - a[1])
    .map(([topic]) => topic);

  return { score, total, percentage, weakTopics, details };
}

export function calculateNextReview(
  state: { intervalDays: number; easeFactor: number; repetitions: number },
  quality: 1 | 2 | 3 | 4,
  now = new Date()
): { intervalDays: number; easeFactor: number; repetitions: number; nextReviewAt: string } {
  // quality: 1 = again/hard, 2 = medium, 3 = good, 4 = easy
  let { intervalDays, easeFactor, repetitions } = state;

  if (quality === 1) {
    repetitions = 0;
    intervalDays = 1;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
  } else {
    repetitions += 1;
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = 3;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    const qMap = { 2: 3, 3: 4, 4: 5 }[quality];
    easeFactor = Math.max(
      1.3,
      Number((easeFactor + (0.1 - (5 - qMap) * (0.08 + (5 - qMap) * 0.02))).toFixed(2))
    );
    if (quality === 4) {
      intervalDays = Math.max(2, Math.round(intervalDays * 1.25));
    }
  }

  const next = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    intervalDays,
    easeFactor,
    repetitions,
    nextReviewAt: next.toISOString(),
  };
}

export function countMindMapNodes(node: MindMapNodeData): number {
  return 1 + node.children.reduce((acc, child) => acc + countMindMapNodes(child), 0);
}

export function flattenMindMapToOutline(
  node: MindMapNodeData,
  depth = 0
): Array<{ id: string; label: string; category: MindMapNodeData['category']; depth: number; explanation: string; important?: boolean }> {
  const result: Array<{ id: string; label: string; category: MindMapNodeData['category']; depth: number; explanation: string; important?: boolean }> = [
    {
      id: node.id,
      label: node.label,
      category: node.category,
      depth,
      explanation: node.explanation,
      important: node.important,
    },
  ];
  for (const child of node.children) {
    result.push(...flattenMindMapToOutline(child, depth + 1));
  }
  return result;
}

export function collectMindMapNodeIds(node: MindMapNodeData): Set<string> {
  const ids = new Set<string>([node.id]);
  for (const child of node.children) {
    for (const id of collectMindMapNodeIds(child)) {
      ids.add(id);
    }
  }
  return ids;
}

export function validateMindMapLinks(root: MindMapNodeData, links: MindMapLink[]): MindMapLink[] {
  const validIds = collectMindMapNodeIds(root);
  const seen = new Set<string>();
  const clean: MindMapLink[] = [];
  for (const link of links) {
    if (!link.fromId || !link.toId || link.fromId === link.toId) continue;
    if (!validIds.has(link.fromId) || !validIds.has(link.toId)) continue;
    const key = `${link.fromId}->${link.toId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({
      id: link.id || `lnk_${link.fromId}_${link.toId}`,
      fromId: link.fromId,
      toId: link.toId,
      label: (link.label || 'يرتبط بـ').trim().slice(0, 40),
    });
  }
  return clean;
}

export function filterCurriculumLessons(
  lessons: LessonSummary[],
  opts: { subjectId?: string; semester?: string; query?: string }
): LessonSummary[] {
  const normQuery = opts.query ? normalizeArabicText(opts.query) : '';
  return lessons.filter((l) => {
    if (opts.subjectId && opts.subjectId !== 'all' && l.subjectId !== opts.subjectId) {
      return false;
    }
    if (opts.semester && opts.semester !== 'all' && l.semester && l.semester !== opts.semester) {
      return false;
    }
    if (normQuery) {
      const hay = normalizeArabicText(
        `${l.titleAr} ${l.titleEn} ${l.unitTitleAr} ${l.unitTitleEn} ${l.sourceBook}`
      );
      return hay.includes(normQuery);
    }
    return true;
  });
}

export function computeUnderstandingLevel(params: {
  completedLessonsCount: number;
  examsTaken: number;
  avgExamScore: number;
}): StudentMemoryProfile['understandingLevel'] {
  if (params.examsTaken >= 2 && params.avgExamScore >= 85 && params.completedLessonsCount >= 2) {
    return 'متقدم';
  }
  if (params.avgExamScore >= 70 || params.completedLessonsCount >= 2) {
    return 'جيد';
  }
  if (params.completedLessonsCount >= 1 || params.examsTaken >= 1) {
    return 'متنامي';
  }
  return 'مبتدئ';
}
