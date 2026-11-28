import type { AppLanguage, ExplanationMode, NavSection } from '../types';

export const NAV_ITEMS: Array<{
  id: NavSection;
  ar: string;
  en: string;
}> = [
  { id: 'home', ar: 'الرئيسية', en: 'Dashboard' },
  { id: 'curriculum', ar: 'المناهج والدروس', en: 'Curriculum' },
  { id: 'goals', ar: 'أهداف المذاكرة', en: 'Study Goals' },
  { id: 'tutor', ar: 'المعلم الذكي', en: 'Smart Tutor' },
  { id: 'coach', ar: 'مساعد المذاكرة', en: 'Study Coach' },
  { id: 'games', ar: 'ألعاب الحفظ', en: 'Memory Games' },
  { id: 'mindmap', ar: 'الخريطة الذهنية', en: 'Mind Maps' },
  { id: 'classroom', ar: 'الفصل الصوتي', en: 'Voice Classroom' },
  { id: 'documents', ar: 'تحليل الملفات PDF', en: 'PDF Intelligence' },
  { id: 'exams', ar: 'الامتحانات', en: 'Exam Center' },
  { id: 'revision', ar: 'المراجعة والخطة', en: 'Revision & Plan' },
  { id: 'admin', ar: 'لوحة المسؤول', en: 'Admin Center' },
  { id: 'settings', ar: 'الإعدادات والملف', en: 'Settings' },
];

export const EXPLANATION_MODES: Array<{
  id: ExplanationMode;
  ar: string;
  en: string;
}> = [
  { id: 'egyptian', ar: 'باللهجة المصرية', en: 'Egyptian Dialect' },
  { id: 'fusha', ar: 'بالعربية الفصحى', en: 'Modern Standard Arabic' },
  { id: 'beginner', ar: 'مبسط للمبتدئين', en: 'Beginner Friendly' },
  { id: 'detailed', ar: 'شرح تفصيلي', en: 'Detailed' },
  { id: 'academic', ar: 'أكاديمي منهجي', en: 'Academic' },
  { id: 'examples', ar: 'بالأمثلة والمسائل', en: 'With Examples' },
  { id: 'step_by_step', ar: 'خطوة بخطوة', en: 'Step by Step' },
  { id: 'qa', ar: 'سؤال وجواب', en: 'Interactive Q&A' },
  { id: 'visual', ar: 'وصف بصري ورسوم', en: 'Visual & Diagrams' },
  { id: 'voice', ar: 'أسلوب الإلقاء الصوتي', en: 'Voice Style' },
];

export function t(lang: AppLanguage, ar: string, en: string): string {
  return lang === 'en' ? en : ar;
}
