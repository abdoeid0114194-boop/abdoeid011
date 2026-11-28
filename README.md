# NEXUS STUDY AI

منصة تعليمية تفاعلية متكاملة مدعومة بالذكاء الاصطناعي — مصممة بواجهة عربية كاملة (RTL) مع دعم اللغة الإنجليزية والوضعين الليلي والنهاري، وببنية قابلة للتوسع لمناهج متعددة بدءًا بالمنهج المصري.

## 1. نتيجة فحص بيئة العمل والمشروع
- تم فحص مستودع المشروع الحالي: بيئة تشغيل Node.js (`v22.23.5`) + Express + React 19 + TypeScript + Vite (`http://localhost:3000`) و`python3`.
- **حالة محرك NEXUS الأساسي**: لا توجد ملفات محرك NEXUS محلي في المستودع ولا عنوان `NEXUS_ENGINE_URL` مضبوط. لذلك يعمل التطبيق بشفافية عبر **NEXUS AI Orchestrator** الذي يفحص وجود محرك NEXUS الحقيقي ويعرض حالته بوضوح (`غير متصل` إذا لم يُضبط)، ويوجه المهام عبر **NEXUS Multi-Model Router** إلى `@google/genai` على الخادم (`GEMINI_API_KEY`).

## 2. ما تم تنفيذه وتشغيله فعليًا (Live Full-Stack Web App)
- **الخادم وقاعدة البيانات (`server.ts`, `server/db.ts`, `server/seed.ts`, `server/routes.ts`, `server/nexusOrchestrator.ts`)**:
  - قاعدة بيانات SQLite دائمة (`data/nexus_study.db`) باستعلامات محمية بـ Parameterized Queries.
  - مصادقة آمنة بتجزئة `scrypt` ورموز جلسات `Bearer` في الذاكرة (مع حساب تجريبي للدخول السريع).
  - **NEXUS Curriculum Engine**: مناهج الصفوف الثانوية المصرية (الكيمياء، الفيزياء، الأحياء، الرياضيات) بأهداف التعلم والتعريفات والقوانين والأمثلة والمصادر الموثقة.
  - **NEXUS Smart Tutor**: محادثة تعليمية بـ 10 أساليب شرح (منها اللهجة المصرية والفصحى والمبسط والأكاديمي) مع استرجاع RAG موثق بأرقام الصفحات.
  - **NEXUS Mind Map Engine**: خريطة ذهنية تفاعلية (تكبير/تصغير، تحريك، تعديل، إضافة فروع، 4 أوضاع عرض: Mind Map / Tree / Outline / Concept Map، شرح صوتي لأي عقدة، حفظ وتصدير PNG/PDF).
  - **NEXUS Live AI Classroom**: فصل صوتي بحوار طبيعي بين مدرسَين (أ. طارق وأ. سلمى) مع دعم Gemini TTS ووضع بديل Web Speech، والتحكم في السرعة والمقاطعة الفورية بالسؤال النصي أو الصوتي.
  - **NEXUS Document Intelligence**: رفع وتحليل ملفات PDF و TXT حتى 15MB مع فحص الترويسة (`%PDF-`)، اختيار نطاق الصفحات، لوحة التحليل الـ 10 نقاط، والأسئلة الموثقة برقم الصفحة.
  - **NEXUS Exam Generator & Smart Revision**: توليد امتحانات مؤقتة وتصحيحها مع شرح سبب صحة الإجابة الصحيحة وسبب خطأ كل اختيار آخر، واكتشاف نقاط الضعف، وبطاقات مراجعة متباعدة (SM-2) وخطة مذاكرة.
  - **NEXUS Admin Control Center**: لوحة تحكم مسؤول محمية برمز مرور مع سجل استخدام النماذج وسجل العمليات الإدارية وإضافة دروس جديدة.

## 3. حزم البنية المرجعية المرفقة (`/platform/`)
- `platform/database/schema.sql`: مخطط PostgreSQL الكامل (38 جدولًا) مع `pgvector` وسياسات Supabase Row Level Security.
- `platform/backend/main.py` و `platform/backend/openapi.yaml`: بوابة FastAPI وتوثيق OpenAPI 3.1.
- `platform/mobile_flutter/lib/main.dart`: نقطة بداية تطبيق Flutter (Material 3 + RTL + Riverpod + GoRouter).

## 4. التشغيل والاختبار
```bash
npm install
npm run dev          # تشغيل الخادم والواجهة على المنفذ 3000
npm run lint         # فحص TypeScript
npm run build        # بناء نسخة الإنتاج
npx --yes tsx --test src/utils/studyMath.test.ts  # تشغيل اختبارات الوحدة
```
