import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Plus,
  Save,
  Download,
  Printer,
  Volume2,
  Trash2,
  RefreshCw,
  ChevronDown,
  ChevronLeft,
  Link2,
  RotateCcw,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import { countMindMapNodes, flattenMindMapToOutline, validateMindMapLinks } from '../utils/studyMath';
import type {
  AppLanguage,
  DocumentRecord,
  LessonSummary,
  MindMapLink,
  MindMapNodeData,
  SavedMindMap,
} from '../types';

interface MindMapViewProps {
  lang: AppLanguage;
  lessons: LessonSummary[];
  documents: DocumentRecord[];
  initialLessonId?: string | null;
  initialDocId?: string | null;
}

type ViewMode = 'mindmap' | 'tree' | 'outline' | 'concept';

function findNodeById(root: MindMapNodeData, targetId: string): MindMapNodeData | null {
  if (root.id === targetId) return root;
  for (const child of root.children) {
    const found = findNodeById(child, targetId);
    if (found) return found;
  }
  return null;
}

function updateNodeInTree(
  root: MindMapNodeData,
  targetId: string,
  updater: (node: MindMapNodeData) => MindMapNodeData
): MindMapNodeData {
  if (root.id === targetId) {
    return updater(root);
  }
  return {
    ...root,
    children: root.children.map((c) => updateNodeInTree(c, targetId, updater)),
  };
}

function deleteNodeInTree(root: MindMapNodeData, targetId: string): MindMapNodeData {
  return {
    ...root,
    children: root.children
      .filter((c) => c.id !== targetId)
      .map((c) => deleteNodeInTree(c, targetId)),
  };
}

function clearCustomPositions(node: MindMapNodeData): MindMapNodeData {
  const { x: _x, y: _y, ...rest } = node;
  return {
    ...rest,
    children: node.children.map(clearCustomPositions),
  };
}

interface PositionedNode {
  node: MindMapNodeData;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
}

function layoutRadialMindMap(root: MindMapNodeData): PositionedNode[] {
  const nodes: PositionedNode[] = [];
  const cx = typeof root.x === 'number' ? root.x : 560;
  const cy = typeof root.y === 'number' ? root.y : 340;
  nodes.push({ node: root, x: cx, y: cy });

  if (root.collapsed || root.children.length === 0) return nodes;

  const mainCount = root.children.length;
  root.children.forEach((branch, bIdx) => {
    const angle = (bIdx / mainCount) * Math.PI * 2 - Math.PI / 2;
    const bx = typeof branch.x === 'number' ? branch.x : Math.max(130, Math.min(990, cx + Math.cos(angle) * 230));
    const by = typeof branch.y === 'number' ? branch.y : Math.max(90, Math.min(590, cy + Math.sin(angle) * 165));
    nodes.push({ node: branch, x: bx, y: by, parentX: cx, parentY: cy });

    if (!branch.collapsed && branch.children.length > 0) {
      const subCount = branch.children.length;
      branch.children.forEach((sub, sIdx) => {
        const spread = subCount > 2 ? 0.82 : 1.08;
        const subAngle = angle + (sIdx - (subCount - 1) / 2) * spread;
        const sx = typeof sub.x === 'number' ? sub.x : Math.max(92, Math.min(1028, bx + Math.cos(subAngle) * 205));
        const sy = typeof sub.y === 'number' ? sub.y : Math.max(42, Math.min(638, by + Math.sin(subAngle) * 145));
        nodes.push({ node: sub, x: sx, y: sy, parentX: bx, parentY: by });
      });
    }
  });

  return nodes;
}

export const MindMapView: React.FC<MindMapViewProps> = ({
  lang,
  lessons,
  documents,
  initialLessonId,
  initialDocId,
}) => {
  const [maps, setMaps] = useState<SavedMindMap[]>([]);
  const [activeMap, setActiveMap] = useState<SavedMindMap | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('mindmap');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingCanvas, setDraggingCanvas] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [draggingNode, setDraggingNode] = useState<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origNodeX: number;
    origNodeY: number;
  } | null>(null);

  const [sourceLessonId, setSourceLessonId] = useState(initialLessonId || '');
  const [sourceDocId, setSourceDocId] = useState(initialDocId || '');
  const [customTopic, setCustomTopic] = useState('');
  const [newBranchLabel, setNewBranchLabel] = useState('');
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    apiFetch<{ mindMaps: SavedMindMap[] }>('/mindmaps')
      .then((res) => {
        setMaps(res.mindMaps);
        if (res.mindMaps.length > 0) {
          setActiveMap(res.mindMaps[0]);
          setSelectedNodeId(res.mindMaps[0].root.id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialLessonId) {
      setSourceLessonId(initialLessonId);
      setSourceDocId('');
    }
  }, [initialLessonId]);

  useEffect(() => {
    if (initialDocId) {
      setSourceDocId(initialDocId);
      setSourceLessonId('');
    }
  }, [initialDocId]);

  const selectedNode = useMemo(() => {
    if (!activeMap || !selectedNodeId) return null;
    return findNodeById(activeMap.root, selectedNodeId);
  }, [activeMap, selectedNodeId]);

  const positioned = useMemo(() => {
    if (!activeMap) return [];
    return layoutRadialMindMap(activeMap.root);
  }, [activeMap]);

  const positionLookup = useMemo(() => {
    const map = new Map<string, PositionedNode>();
    for (const p of positioned) {
      map.set(p.node.id, p);
    }
    return map;
  }, [positioned]);

  const outlineItems = useMemo(() => {
    if (!activeMap) return [];
    return flattenMindMapToOutline(activeMap.root);
  }, [activeMap]);

  const validLinks = useMemo(() => {
    if (!activeMap) return [];
    return validateMindMapLinks(activeMap.root, activeMap.links || []);
  }, [activeMap]);

  async function handleGenerate(detailLevel: 'simpler' | 'standard' | 'detailed' = 'standard') {
    setError(null);
    setStatusMsg(null);
    if (!sourceLessonId && !sourceDocId && !customTopic.trim() && !activeMap?.title) {
      setError(t(lang, 'اختر درسًا أو ملفًا أو اكتب موضوعًا لتوليد الخريطة الذهنية.', 'Choose a lesson, PDF, or enter a topic to generate a mind map.'));
      return;
    }
    setGenerating(true);
    try {
      const res = await apiFetch<{ mindMap: SavedMindMap }>('/ai/mindmap', {
        method: 'POST',
        body: JSON.stringify({
          lessonId: sourceLessonId || undefined,
          documentId: !sourceLessonId && sourceDocId ? sourceDocId : undefined,
          topic: !sourceLessonId && !sourceDocId ? (customTopic.trim() || activeMap?.title) : undefined,
          detailLevel,
          language: lang,
        }),
      });
      setMaps((prev) => [res.mindMap, ...prev]);
      setActiveMap(res.mindMap);
      setSelectedNodeId(res.mindMap.root.id);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر إنشاء الخريطة الذهنية.', 'Failed to generate mind map.'));
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveMap() {
    if (!activeMap) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const cleanLinks = validateMindMapLinks(activeMap.root, activeMap.links || []);
      await apiFetch(`/mindmaps/${activeMap.id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: activeMap.title, root: activeMap.root, links: cleanLinks }),
      });
      const updatedMap = { ...activeMap, links: cleanLinks };
      setActiveMap(updatedMap);
      setMaps((prev) => prev.map((m) => (m.id === activeMap.id ? updatedMap : m)));
      setStatusMsg(t(lang, 'تم حفظ الخريطة والروابط والمواقع في حسابك.', 'Mind map, links, and positions saved to your account.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر حفظ التعديلات.', 'Failed to save mind map.'));
    } finally {
      setSaving(false);
    }
  }

  function handleAddChildBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMap || !selectedNode || !newBranchLabel.trim()) return;
    const newChild: MindMapNodeData = {
      id: `node_${Date.now().toString(36)}`,
      label: newBranchLabel.trim(),
      category: selectedNode.category === 'root' ? 'main' : 'sub',
      explanation: t(lang, 'أضف شرحًا تفصيليًا لهذا المفهوم من اللوحة الجانبية.', 'Add detailed explanation here.'),
      children: [],
    };
    const updatedRoot = updateNodeInTree(activeMap.root, selectedNode.id, (n) => ({
      ...n,
      collapsed: false,
      children: [...n.children, newChild],
    }));
    setActiveMap({ ...activeMap, root: updatedRoot });
    setSelectedNodeId(newChild.id);
    setNewBranchLabel('');
  }

  function handleAddConceptLink(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMap || !selectedNode || !linkTargetId || linkTargetId === selectedNode.id) return;
    const nextLink: MindMapLink = {
      id: `lnk_${Date.now().toString(36)}`,
      fromId: selectedNode.id,
      toId: linkTargetId,
      label: linkLabel.trim() || t(lang, 'يرتبط بـ', 'relates to'),
    };
    const merged = validateMindMapLinks(activeMap.root, [...(activeMap.links || []), nextLink]);
    setActiveMap({ ...activeMap, links: merged });
    setLinkLabel('');
    setLinkTargetId('');
  }

  function handleRemoveLink(linkId: string) {
    if (!activeMap) return;
    setActiveMap({
      ...activeMap,
      links: (activeMap.links || []).filter((l) => l.id !== linkId),
    });
  }

  function handleToggleCollapse(nodeId: string) {
    if (!activeMap) return;
    setActiveMap({
      ...activeMap,
      root: updateNodeInTree(activeMap.root, nodeId, (n) => ({ ...n, collapsed: !n.collapsed })),
    });
  }

  function handleResetLayout() {
    if (!activeMap) return;
    setActiveMap({
      ...activeMap,
      root: clearCustomPositions(activeMap.root),
    });
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  async function handleSpeakSelectedNode() {
    if (!selectedNode) return;
    setSpeaking(true);
    const script = `${selectedNode.label}. ${selectedNode.explanation}`;
    try {
      const res = await apiFetch<{ base64Wav: string }>('/ai/tts', {
        method: 'POST',
        body: JSON.stringify({ mode: 'single', text: script, voiceName: 'Puck' }),
      });
      const audio = new Audio(`data:audio/wav;base64,${res.base64Wav}`);
      audio.onended = () => setSpeaking(false);
      await audio.play();
    } catch {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(script);
        utter.lang = lang === 'en' ? 'en-US' : 'ar-EG';
        utter.onend = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
      } else {
        setSpeaking(false);
      }
    }
  }

  function handleExportPng() {
    if (!svgRef.current || !activeMap) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1400;
      canvas.height = 840;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${activeMap.title.replace(/\s+/g, '_')}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function handleCanvasMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (draggingNode && activeMap && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const scaleX = rect.width > 0 ? (1120 / rect.width) / zoom : 1;
      const scaleY = rect.height > 0 ? (680 / rect.height) / zoom : 1;
      const dx = (e.clientX - draggingNode.startClientX) * scaleX;
      const dy = (e.clientY - draggingNode.startClientY) * scaleY;
      const nextX = Math.max(85, Math.min(1035, Math.round(draggingNode.origNodeX + dx)));
      const nextY = Math.max(40, Math.min(640, Math.round(draggingNode.origNodeY + dy)));
      setActiveMap({
        ...activeMap,
        root: updateNodeInTree(activeMap.root, draggingNode.nodeId, (n) => ({ ...n, x: nextX, y: nextY })),
      });
      return;
    }
    if (draggingCanvas) {
      setPan({
        x: draggingCanvas.origX + (e.clientX - draggingCanvas.startX),
        y: draggingCanvas.origY + (e.clientY - draggingCanvas.startY),
      });
    }
  }

  return (
    <div className="space-y-5">
      {/* Generator & Saved Maps Bar */}
      <section className="no-print grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-end gap-3 lg:col-span-8">
          <div className="min-w-44 flex-1">
            <label htmlFor="mm-lesson" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'من درس منهجي', 'From Lesson')}
            </label>
            <select
              id="mm-lesson"
              value={sourceLessonId}
              onChange={(e) => {
                setSourceLessonId(e.target.value);
                if (e.target.value) setSourceDocId('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">{t(lang, '— اختر درسًا —', '— Select lesson —')}</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'en' ? l.titleEn : l.titleAr}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-40 flex-1">
            <label htmlFor="mm-doc" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'أو من ملف PDF مرفوع', 'Or Uploaded PDF')}
            </label>
            <select
              id="mm-doc"
              value={sourceDocId}
              onChange={(e) => {
                setSourceDocId(e.target.value);
                if (e.target.value) setSourceLessonId('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">{t(lang, '— اختر ملفًا —', '— Select PDF —')}</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fileName}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-44 flex-1">
            <label htmlFor="mm-topic" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'أو موضوع حر', 'Or Custom Topic')}
            </label>
            <input
              id="mm-topic"
              type="text"
              value={customTopic}
              onChange={(e) => {
                setCustomTopic(e.target.value);
                if (e.target.value) {
                  setSourceLessonId('');
                  setSourceDocId('');
                }
              }}
              placeholder={t(lang, 'مثال: قوانين كيرشوف', 'e.g. Kirchhoff Laws')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerate('standard')}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
          >
            {generating ? t(lang, 'جاري التوليد...', 'Generating...') : t(lang, 'توليد خريطة ذهنية', 'Generate Mind Map')}
          </button>
        </div>

        <div className="flex flex-wrap items-end justify-end gap-2 lg:col-span-4">
          <div className="min-w-44 flex-1">
            <label htmlFor="mm-saved" className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, `الخرائط المحفوظة (${maps.length})`, `Saved Maps (${maps.length})`)}
            </label>
            <select
              id="mm-saved"
              value={activeMap?.id || ''}
              onChange={(e) => {
                const found = maps.find((m) => m.id === e.target.value) || null;
                setActiveMap(found);
                setSelectedNodeId(found ? found.root.id : null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {maps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({countMindMapNodes(m.root)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      {activeMap ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Interactive Canvas & View Switcher */}
          <section className="space-y-3 lg:col-span-8">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    ['mindmap', t(lang, 'خريطة ذهنية', 'Mind Map')],
                    ['tree', t(lang, 'عرض شجري', 'Tree View')],
                    ['outline', t(lang, 'مخطط نصي', 'Outline')],
                    ['concept', t(lang, 'خريطة مفاهيم', 'Concept Map')],
                  ] as Array<[ViewMode, string]>
                ).map(([vm, label]) => (
                  <button
                    key={vm}
                    type="button"
                    onClick={() => setViewMode(vm)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      viewMode === vm
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                  aria-label={t(lang, 'تكبير', 'Zoom In')}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
                  aria-label={t(lang, 'تصغير', 'Zoom Out')}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  aria-label={t(lang, 'إعادة ترتيب التخطيط', 'Reset layout')}
                  title={t(lang, 'إعادة ترتيب التخطيط', 'Reset layout')}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerate('simpler')}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t(lang, 'أبسط', 'Simpler')}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveMap}
                  className="flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? t(lang, 'حفظ...', 'Saving...') : t(lang, 'حفظ', 'Save')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  aria-label={t(lang, 'تصدير PNG', 'Export PNG')}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  aria-label={t(lang, 'تصدير PDF', 'Export PDF')}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            </div>

            {/* Canvas Viewport */}
            <div className="min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {viewMode === 'mindmap' && (
                <div
                  data-testid="mindmap-canvas"
                  className="relative h-[520px] w-full cursor-grab select-none overflow-hidden bg-slate-50/70 active:cursor-grabbing dark:bg-slate-950"
                  onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest('[data-node-id]')) return;
                    setDraggingCanvas({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
                  }}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={() => {
                    setDraggingCanvas(null);
                    setDraggingNode(null);
                  }}
                  onMouseLeave={() => {
                    setDraggingCanvas(null);
                    setDraggingNode(null);
                  }}
                >
                  <p className="pointer-events-none absolute start-3 top-2.5 z-10 text-[11px] text-slate-500 dark:text-slate-400">
                    {t(lang, 'اسحب أي عقدة لتحريكها · اضغط +/- لفتح وغلق الفروع', 'Drag any node to move · Click +/- to collapse/expand')}
                  </p>
                  <svg
                    ref={svgRef}
                    viewBox="0 0 1120 680"
                    className="h-full w-full"
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: 'center center',
                    }}
                  >
                    {/* Hierarchy Edges */}
                    {positioned.map((item) =>
                      item.parentX !== undefined && item.parentY !== undefined ? (
                        <path
                          key={`edge_${item.node.id}`}
                          d={`M ${item.parentX} ${item.parentY} Q ${(item.parentX + item.x) / 2} ${item.parentY}, ${item.x} ${item.y}`}
                          fill="none"
                          stroke="#94a3b8"
                          strokeWidth={item.node.category === 'main' ? 2.5 : 1.5}
                          strokeOpacity={0.75}
                        />
                      ) : null
                    )}

                    {/* Custom Cross-Concept Links */}
                    {validLinks.map((lnk) => {
                      const fromPos = positionLookup.get(lnk.fromId);
                      const toPos = positionLookup.get(lnk.toId);
                      if (!fromPos || !toPos) return null;
                      const mx = (fromPos.x + toPos.x) / 2;
                      const my = (fromPos.y + toPos.y) / 2 - 28;
                      return (
                        <g key={lnk.id}>
                          <path
                            d={`M ${fromPos.x} ${fromPos.y} Q ${mx} ${my}, ${toPos.x} ${toPos.y}`}
                            fill="none"
                            stroke="#d97706"
                            strokeWidth={2}
                            strokeDasharray="6 4"
                          />
                          <text
                            x={mx}
                            y={my + 6}
                            textAnchor="middle"
                            fill="#b45309"
                            fontSize={10.5}
                            fontWeight={700}
                          >
                            {lnk.label}
                          </text>
                        </g>
                      );
                    })}

                    {/* Nodes */}
                    {positioned.map((item) => {
                      const isSel = selectedNodeId === item.node.id;
                      const isRoot = item.node.category === 'root';
                      const w = isRoot ? 196 : 162;
                      const h = isRoot ? 56 : 46;
                      const fill = isRoot
                        ? '#1d4ed8'
                        : item.node.category === 'law'
                          ? '#047857'
                          : isSel
                            ? '#0284c7'
                            : '#ffffff';
                      const textFill = isRoot || item.node.category === 'law' || isSel ? '#ffffff' : '#0f172a';
                      const hasChildren = item.node.children.length > 0;
                      return (
                        <g
                          key={item.node.id}
                          data-node-id={item.node.id}
                          transform={`translate(${item.x - w / 2}, ${item.y - h / 2})`}
                          className="cursor-move"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedNodeId(item.node.id);
                            setDraggingNode({
                              nodeId: item.node.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origNodeX: item.x,
                              origNodeY: item.y,
                            });
                          }}
                        >
                          <rect
                            width={w}
                            height={h}
                            rx={12}
                            fill={fill}
                            stroke={isSel ? '#0f172a' : '#cbd5e1'}
                            strokeWidth={isSel ? 2.2 : 1.2}
                          />
                          <text
                            x={w / 2}
                            y={h / 2 + 4}
                            textAnchor="middle"
                            fill={textFill}
                            fontSize={isRoot ? 13 : 11.5}
                            fontWeight={700}
                          >
                            {item.node.label.slice(0, 22)}
                          </text>

                          {hasChildren && (
                            <g
                              transform={`translate(${w - 14}, -6)`}
                              className="cursor-pointer"
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                handleToggleCollapse(item.node.id);
                              }}
                            >
                              <circle r={10} fill="#0f172a" />
                              <text
                                x={0}
                                y={3.5}
                                textAnchor="middle"
                                fill="#ffffff"
                                fontSize={12}
                                fontWeight={700}
                              >
                                {item.node.collapsed ? '+' : '−'}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}

              {viewMode === 'tree' && (
                <div className="space-y-2 p-5">
                  <TreeBranch
                    node={activeMap.root}
                    depth={0}
                    selectedNodeId={selectedNodeId}
                    onSelect={setSelectedNodeId}
                    onToggleCollapse={handleToggleCollapse}
                  />
                </div>
              )}

              {viewMode === 'outline' && (
                <div className="divide-y divide-slate-100 p-5 dark:divide-slate-800">
                  {outlineItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedNodeId(item.id)}
                      style={{ paddingInlineStart: `${item.depth * 20}px` }}
                      className="flex w-full items-start justify-between gap-4 py-2.5 text-start hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{item.label}</p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.explanation}</p>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-slate-400">{item.category}</span>
                    </button>
                  ))}
                </div>
              )}

              {viewMode === 'concept' && (
                <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
                  {outlineItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedNodeId(item.id)}
                      className={`rounded-xl border p-4 text-start transition-colors ${
                        selectedNodeId === item.id
                          ? 'border-blue-600 bg-blue-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                          : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
                      }`}
                    >
                      <p className="text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                        {item.category} {item.important ? '· مهم جدًا' : ''}
                      </p>
                      <h4 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {item.label}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.explanation}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Node Inspector, Concept Linker & Editor Drawer */}
          <aside className="no-print space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            {selectedNode ? (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-semibold text-blue-700 dark:text-sky-400">
                      {t(lang, 'تفاصيل المفهوم', 'Concept Inspector')} · {selectedNode.category}
                    </p>
                    <h3 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {selectedNode.label}
                    </h3>
                  </div>
                  {selectedNode.id !== activeMap.root.id && (
                    <button
                      type="button"
                      aria-label={t(lang, 'حذف الفرع', 'Delete branch')}
                      onClick={() => {
                        const updatedRoot = deleteNodeInTree(activeMap.root, selectedNode.id);
                        setActiveMap({
                          ...activeMap,
                          root: updatedRoot,
                          links: validateMindMapLinks(updatedRoot, activeMap.links || []),
                        });
                        setSelectedNodeId(activeMap.root.id);
                      }}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSpeakSelectedNode}
                  disabled={speaking}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>
                    {speaking
                      ? t(lang, 'جاري الشرح بالصوت...', 'Speaking...')
                      : t(lang, 'اشرح لي النقطة دي بالصوت', 'Explain this point by voice')}
                  </span>
                </button>

                <div>
                  <label htmlFor="node-label-edit" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t(lang, 'تعديل العنوان', 'Edit Title')}
                  </label>
                  <input
                    id="node-label-edit"
                    type="text"
                    value={selectedNode.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setActiveMap({
                        ...activeMap,
                        root: updateNodeInTree(activeMap.root, selectedNode.id, (n) => ({ ...n, label: val })),
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label htmlFor="node-exp-edit" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t(lang, 'الشرح التفصيلي للمفهوم', 'Detailed Explanation')}
                  </label>
                  <textarea
                    id="node-exp-edit"
                    rows={3}
                    value={selectedNode.explanation}
                    onChange={(e) => {
                      const val = e.target.value;
                      setActiveMap({
                        ...activeMap,
                        root: updateNodeInTree(activeMap.root, selectedNode.id, (n) => ({ ...n, explanation: val })),
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                {/* Add Child Branch */}
                <form onSubmit={handleAddChildBranch} className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <label htmlFor="new-branch-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(lang, 'إضافة فرع جديد تحت هذا المفهوم', 'Add Child Branch')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="new-branch-input"
                      type="text"
                      value={newBranchLabel}
                      onChange={(e) => setNewBranchLabel(e.target.value)}
                      placeholder={t(lang, 'اسم المفهوم الفرعي...', 'Sub-concept name...')}
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t(lang, 'إضافة', 'Add')}</span>
                    </button>
                  </div>
                </form>

                {/* Cross-Concept Linker */}
                <form onSubmit={handleAddConceptLink} className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Link2 className="h-3.5 w-3.5 text-amber-600" />
                    <span>{t(lang, 'ربط هذا المفهوم بمفهوم آخر', 'Link to Another Concept')}</span>
                  </p>
                  <select
                    value={linkTargetId}
                    onChange={(e) => setLinkTargetId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">{t(lang, '— اختر المفهوم المستهدف —', '— Target concept —')}</option>
                    {outlineItems
                      .filter((it) => it.id !== selectedNode.id)
                      .map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.label}
                        </option>
                      ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder={t(lang, 'نوع العلاقة (مثال: يؤثر في)', 'Relation label (e.g. affects)')}
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!linkTargetId}
                      className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                      {t(lang, 'ربط', 'Link')}
                    </button>
                  </div>

                  {validLinks.length > 0 && (
                    <ul className="space-y-1 pt-1 text-[11px]">
                      {validLinks.map((lnk) => {
                        const fromNode = findNodeById(activeMap.root, lnk.fromId);
                        const toNode = findNodeById(activeMap.root, lnk.toId);
                        return (
                          <li
                            key={lnk.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60"
                          >
                            <span className="truncate text-slate-700 dark:text-slate-300">
                              {fromNode?.label} ← ({lnk.label}) → {toNode?.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveLink(lnk.id)}
                              className="text-red-500 hover:text-red-700"
                            >
                              ×
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </form>
              </>
            ) : (
              <p className="text-xs text-slate-500">{t(lang, 'اضغط على أي عقدة لعرض شرحها وتعديلها.', 'Click any node to inspect or edit it.')}</p>
            )}
          </aside>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {t(lang, 'اختر درسًا أو ملفًا أو اكتب موضوعًا أعلاه لإنشاء أول خريطة ذهنية.', 'Select a lesson, PDF, or enter a topic above to build your first mind map.')}
        </div>
      )}
    </div>
  );
};

const TreeBranch: React.FC<{
  node: MindMapNodeData;
  depth: number;
  selectedNodeId: string | null;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string) => void;
}> = ({ node, depth, selectedNodeId, onSelect, onToggleCollapse }) => {
  const hasChildren = node.children.length > 0;
  return (
    <div style={{ marginInlineStart: `${depth * 18}px` }} className="space-y-1.5">
      <div className="flex items-center gap-2">
        {hasChildren ? (
          <button
            type="button"
            aria-label={node.collapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}
            onClick={() => onToggleCollapse(node.id)}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {node.collapsed ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="inline-block w-6" />
        )}
        <button
          type="button"
          onClick={() => onSelect(node.id)}
          className={`flex-1 rounded-lg border px-3 py-2 text-start text-xs font-semibold transition-colors ${
            selectedNodeId === node.id
              ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-sky-500 dark:bg-sky-950/40 dark:text-sky-100'
              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
          }`}
        >
          {node.label}
        </button>
      </div>
      {!node.collapsed &&
        node.children.map((child) => (
          <TreeBranch
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedNodeId={selectedNodeId}
            onSelect={onSelect}
            onToggleCollapse={onToggleCollapse}
          />
        ))}
    </div>
  );
};
