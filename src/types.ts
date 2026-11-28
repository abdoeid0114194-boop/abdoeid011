export type AppLanguage = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export type NavSection =
  | 'home'
  | 'curriculum'
  | 'goals'
  | 'tutor'
  | 'coach'
  | 'games'
  | 'mindmap'
  | 'classroom'
  | 'documents'
  | 'exams'
  | 'revision'
  | 'admin'
  | 'settings';

export type ExplanationMode =
  | 'beginner'
  | 'detailed'
  | 'academic'
  | 'examples'
  | 'visual'
  | 'voice'
  | 'qa'
  | 'step_by_step'
  | 'egyptian'
  | 'fusha';

export interface UserSession {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'admin';
  country: string;
  educationSystem: string;
  gradeId: string;
  gradeName: string;
  semester: string;
  preferredSubjects: string[];
  dailyGoalMinutes: number;
  planTier: 'free' | 'pro' | 'institution';
}

export interface GradeInfo {
  id: string;
  country: string;
  systemName: string;
  stage: string;
  nameAr: string;
  nameEn: string;
}

export interface SubjectInfo {
  id: string;
  gradeId: string;
  nameAr: string;
  nameEn: string;
  code: string;
  unitsCount: number;
  lessonsCount: number;
}

export interface LessonSummary {
  id: string;
  subjectId: string;
  country?: string;
  systemName?: string;
  stage?: string;
  semester?: string;
  isSampleReference?: boolean;
  unitTitleAr: string;
  unitTitleEn: string;
  titleAr: string;
  titleEn: string;
  sourceBook: string;
  curriculumYear: string;
  pageRange: string;
  difficulty: 'أساسي' | 'متوسط' | 'متقدم';
  completed?: boolean;
}

export interface LessonDetail extends LessonSummary {
  objectives: string[];
  keyConcepts: string[];
  definitions: Array<{ term: string; definition: string; page?: number }>;
  laws: Array<{ title: string; formula: string; explanation: string; page?: number }>;
  examples: Array<{ title: string; problem: string; solution: string }>;
  sections: Array<{ id: string; heading: string; content: string; pageNumber: number }>;
}

export interface GroundedCitation {
  sourceTitle: string;
  pageNumber?: number;
  snippet: string;
}

export type VisualDiagramType =
  | 'equilibrium_scales'
  | 'electric_circuit'
  | 'plant_turgor'
  | 'calculus_slope'
  | 'study_roadmap'
  | 'concept_spark';

export type VisualPaletteTheme = 'sky' | 'emerald' | 'amber' | 'violet' | 'rose';

export interface VisualAidSpec {
  diagramType: VisualDiagramType;
  palette: VisualPaletteTheme;
  imageSrc: string;
  imageAlt: string;
  badgeLabel: string;
  title: string;
  subtitle: string;
  highlights: string[];
  formula?: string;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: ExplanationMode;
  citations?: GroundedCitation[];
  modelUsed?: string;
  visualAid?: VisualAidSpec;
  isLocalFallback?: boolean;
  createdAt: string;
}

export interface MindMapNodeData {
  id: string;
  label: string;
  category: 'root' | 'main' | 'sub' | 'definition' | 'law' | 'example';
  explanation: string;
  important?: boolean;
  collapsed?: boolean;
  x?: number;
  y?: number;
  children: MindMapNodeData[];
}

export interface MindMapLink {
  id: string;
  fromId: string;
  toId: string;
  label: string;
}

export interface SavedMindMap {
  id: string;
  title: string;
  sourceType: 'lesson' | 'document' | 'topic';
  sourceId?: string;
  root: MindMapNodeData;
  links?: MindMapLink[];
  updatedAt: string;
}

export interface ClassroomTurn {
  id: string;
  speaker: 'teacher_a' | 'teacher_b' | 'student';
  speakerName: string;
  text: string;
  emphasis?: string;
}

export interface VoiceSessionRecord {
  id: string;
  topic: string;
  lessonId?: string;
  summary: string;
  turns: ClassroomTurn[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentAnalysis {
  documentName: string;
  pageCount: number;
  status: string;
  ocrUsed?: boolean;
  detectedSubjects: string[];
  detectedLessons: string[];
  keyConcepts: string[];
  summary: string;
  mindMapPreviewTitle: string;
  extractedQuestions: Array<{ question: string; page: number; type: string }>;
  definitionsAndLaws: Array<{ title: string; text: string; page: number }>;
  difficultyLevel: string;
  analyzedPagesRange: string;
}

export interface DocumentRecord {
  id: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  pageCount: number;
  ocrUsed?: boolean;
  status: 'uploaded' | 'analyzed' | 'error';
  analysis: DocumentAnalysis | null;
  createdAt: string;
}

export type QuestionType = 'mcq' | 'true_false' | 'fill_blank' | 'essay' | 'numerical';

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  topic: string;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanationRight: string;
  explanationWrong: Record<string, string>;
}

export interface ExamRecord {
  id: string;
  title: string;
  subjectName: string;
  lessonTitle: string;
  difficulty: string;
  durationMinutes: number;
  questions: ExamQuestion[];
  submittedAt?: string;
  score?: number;
  total?: number;
  percentage?: number;
  studentAnswers?: Record<string, string>;
  weakTopics?: string[];
}

export interface RevisionCard {
  id: string;
  subjectName: string;
  lessonTitle: string;
  front: string;
  back: string;
  cardType: 'definition' | 'law' | 'concept' | 'comparison';
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: string;
}

export interface StudyPlanItem {
  id: string;
  title: string;
  subjectName: string;
  scheduledDate: string;
  durationMinutes: number;
  completed: boolean;
  priority: 'high' | 'medium' | 'normal';
}

export interface StudentMemoryProfile {
  gradeName: string;
  understandingLevel: 'مبتدئ' | 'متنامي' | 'جيد' | 'متقدم';
  completedLessonsCount: number;
  completedLessonTitles: string[];
  examsTaken: number;
  avgExamScore: number;
  weakTopics: Array<{ topic: string; count: number }>;
  activeStudyGoals: string[];
  recentTutorTopics: string[];
  voiceSessionsCount: number;
}

export interface EngineHealth {
  routingPolicy?: string;
  nexusAdapter: {
    status: 'connected' | 'offline';
    configuredUrl: string | null;
    message: string;
  };
  geminiRouter: {
    status: 'ready' | 'missing_key';
    primaryModel: string;
    ttsModel: string;
    transcribeModel?: string;
    message: string;
  };
  database: {
    status: 'connected';
    engine: string;
  };
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  problemTag?: string;
  content: string;
  modelUsed?: string;
  visualAid?: VisualAidSpec;
  createdAt: string;
}

export interface GameScoreRecord {
  id: string;
  subjectId: string;
  subjectName: string;
  gameMode: 'match' | 'blitz' | 'cloze';
  score: number;
  bestStreak: number;
  stars: 1 | 2 | 3;
  accuracy: number;
  createdAt: string;
}

export interface StudyGoalProgressRecord {
  lessonKey: string;
  checkedIds: string[];
  recitedIds: string[];
  lastScore: number;
  updatedAt: string;
}

export interface RecitationAttemptRecord {
  id: string;
  lessonKey: string;
  targetTitle: string;
  studentAnswer: string;
  score: number;
  passed: boolean;
  feedback: string;
  createdAt: string;
}

