import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  cycleStudyStatus,
  deleteCachedStudyDoc,
  getDocCacheKey,
  getSourceProgress,
  getTopicProgress,
  listCachedStudyDocs,
  openStudyDocument,
  pickLocalPdfDocument,
  PROVIDER_META,
  STATUS_META,
  type SelfStudyItem,
  type SelfStudySource,
  type SelfStudyTopic,
  type StudyProvider,
} from '../lib/selfStudy';

interface SelfStudyModalProps {
  open: boolean;
  onClose: () => void;
  topics: SelfStudyTopic[];
  setTopics: (v: SelfStudyTopic[]) => void;
}

interface EditingItemState {
  topicId: string;
  sourceId: string;
  item: SelfStudyItem;
}

export function SelfStudyModal({
  open,
  onClose,
  topics,
  setTopics,
}: SelfStudyModalProps) {
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<StudyProvider>('mit');
  const [cachedFiles, setCachedFiles] = useState<Set<string>>(() => new Set());
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'error' | 'info'; text: string } | null>(
    null
  );

  // Add Topic inline form
  const [addingTopic, setAddingTopic] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');

  // Add Item sheet inside a topic
  const [addingItem, setAddingItem] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemProvider, setNewItemProvider] = useState<StudyProvider>('other');
  const [newItemProblemUrl, setNewItemProblemUrl] = useState('');
  const [newItemSolutionUrl, setNewItemSolutionUrl] = useState('');
  const [newItemLocalFile, setNewItemLocalFile] = useState<string | null>(null);
  const [newItemLocalLabel, setNewItemLocalLabel] = useState<string | null>(null);

  // Edit Item (note, title, urls, delete)
  const [editingItem, setEditingItem] = useState<EditingItemState | null>(null);

  // Refresh cached offline PDFs whenever modal opens
  useEffect(() => {
    if (!open) return;
    void listCachedStudyDocs().then(setCachedFiles);
  }, [open]);

  const activeTopic = useMemo(
    () => topics.find((t) => t.id === activeTopicId) ?? null,
    [topics, activeTopicId]
  );

  // Providers present in active topic
  const availableProviders = useMemo(() => {
    if (!activeTopic) return [] as StudyProvider[];
    const order: StudyProvider[] = ['mit', 'cambridge', 'other'];
    return order.filter((p) => activeTopic.sources.some((s) => s.provider === p));
  }, [activeTopic]);

  // Keep selectedProvider valid when switching topics
  useEffect(() => {
    if (!activeTopic) return;
    if (
      activeTopic.recommendedSource &&
      availableProviders.includes(activeTopic.recommendedSource)
    ) {
      setSelectedProvider(activeTopic.recommendedSource);
    } else if (availableProviders.length > 0) {
      setSelectedProvider(availableProviders[0]);
    } else {
      setSelectedProvider('other');
    }
  }, [activeTopic?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const overallStats = useMemo(() => {
    let done = 0;
    let doing = 0;
    let total = 0;
    for (const t of topics) {
      const p = getTopicProgress(t);
      done += p.done;
      doing += p.doing;
      total += p.total;
    }
    return { done, doing, total };
  }, [topics]);

  if (!open) return null;

  const showBanner = (type: 'error' | 'info', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  };

  const handleOpenDoc = async (
    item: SelfStudyItem,
    kind: 'problem' | 'solution'
  ) => {
    const cacheKey = getDocCacheKey(item.id, kind);
    const url = kind === 'problem' ? item.problemUrl : item.solutionUrl;
    const localFileName = kind === 'problem' ? item.localFileName : null;
    const key = `${item.id}-${kind}`;

    setOpeningKey(key);
    try {
      const res = await openStudyDocument({
        url,
        localFileName,
        cacheKey,
      });
      if (res.cached && res.fileName) {
        setCachedFiles((prev) => new Set([...prev, res.fileName!]));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể mở tài liệu.';
      showBanner('error', msg);
    } finally {
      setOpeningKey(null);
    }
  };

  const handleOpenCoursePage = async (source: SelfStudySource) => {
    if (!source.courseUrl) return;
    setOpeningKey(`course-${source.id}`);
    try {
      await openStudyDocument({
        url: source.courseUrl,
        cacheKey: `course-page-${source.id}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể mở trang môn.';
      showBanner('error', msg);
    } finally {
      setOpeningKey(null);
    }
  };

  const handleCycleStatus = (topicId: string, sourceId: string, itemId: string) => {
    setTopics(
      topics.map((t) =>
        t.id !== topicId
          ? t
          : {
              ...t,
              sources: t.sources.map((s) =>
                s.id !== sourceId
                  ? s
                  : {
                      ...s,
                      items: s.items.map((it) =>
                        it.id !== itemId
                          ? it
                          : { ...it, status: cycleStudyStatus(it.status) }
                      ),
                    }
              ),
            }
      )
    );
  };

  const handleAddTopic = () => {
    const name = newTopicName.trim();
    if (!name) return;
    const id = `topic-${Date.now()}`;
    const created: SelfStudyTopic = {
      id,
      name,
      recommendedSource: 'other',
      sources: [
        {
          id: `src-${Date.now()}`,
          provider: 'other',
          role: 'reference',
          courseCode: 'Tài liệu riêng',
          courseTitle: name,
          hasSolutions: false,
          items: [],
        },
      ],
    };
    setTopics([...topics, created]);
    setNewTopicName('');
    setAddingTopic(false);
    setActiveTopicId(id);
  };

  const handleDeleteTopic = (topicId: string) => {
    setTopics(topics.filter((t) => t.id !== topicId));
    if (activeTopicId === topicId) setActiveTopicId(null);
  };

  const handlePickLocalPdf = async () => {
    try {
      const picked = await pickLocalPdfDocument();
      setNewItemLocalFile(picked.fileName);
      setNewItemLocalLabel(picked.displayName);
      setCachedFiles((prev) => new Set([...prev, picked.fileName]));
      if (!newItemTitle.trim()) {
        setNewItemTitle(picked.displayName.replace(/\.pdf$/i, ''));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể chọn file PDF.';
      if (!msg.includes('Đã hủy')) {
        showBanner('error', msg);
      }
    }
  };

  const handleAddItem = () => {
    if (!activeTopic) return;
    const title = newItemTitle.trim();
    if (!title) return;

    const newItem: SelfStudyItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      problemUrl: newItemProblemUrl.trim() || null,
      solutionUrl: newItemSolutionUrl.trim() || null,
      localFileName: newItemLocalFile,
      status: 'todo',
      note: '',
    };

    const hasSourceForProvider = activeTopic.sources.some(
      (s) => s.provider === newItemProvider
    );

    const updatedTopics = topics.map((t) => {
      if (t.id !== activeTopic.id) return t;
      if (hasSourceForProvider) {
        let added = false;
        return {
          ...t,
          sources: t.sources.map((s) => {
            if (!added && s.provider === newItemProvider) {
              added = true;
              return { ...s, items: [...s.items, newItem] };
            }
            return s;
          }),
        };
      }
      const meta = PROVIDER_META[newItemProvider];
      const createdSource: SelfStudySource = {
        id: `src-${newItemProvider}-${Date.now()}`,
        provider: newItemProvider,
        role: newItemProvider === 'mit' ? 'core' : newItemProvider === 'cambridge' ? 'deep' : 'reference',
        courseCode: meta.label,
        courseTitle: activeTopic.name,
        hasSolutions: Boolean(newItem.solutionUrl),
        items: [newItem],
      };
      return { ...t, sources: [...t.sources, createdSource] };
    });

    setTopics(updatedTopics);
    setSelectedProvider(newItemProvider);
    setNewItemTitle('');
    setNewItemProblemUrl('');
    setNewItemSolutionUrl('');
    setNewItemLocalFile(null);
    setNewItemLocalLabel(null);
    setAddingItem(false);
  };

  const handleSaveEditedItem = () => {
    if (!editingItem) return;
    const { topicId, sourceId, item } = editingItem;
    const cleanTitle = item.title.trim() || 'Tài liệu';
    setTopics(
      topics.map((t) =>
        t.id !== topicId
          ? t
          : {
              ...t,
              sources: t.sources.map((s) =>
                s.id !== sourceId
                  ? s
                  : {
                      ...s,
                      items: s.items.map((it) =>
                        it.id !== item.id
                          ? it
                          : {
                              ...item,
                              title: cleanTitle,
                              problemUrl: item.problemUrl?.trim() || null,
                              solutionUrl: item.solutionUrl?.trim() || null,
                            }
                      ),
                    }
              ),
            }
      )
    );
    setEditingItem(null);
  };

  const handleDeleteItem = (topicId: string, sourceId: string, item: SelfStudyItem) => {
    if (item.localFileName) {
      void deleteCachedStudyDoc(item.localFileName);
    }
    setTopics(
      topics.map((t) =>
        t.id !== topicId
          ? t
          : {
              ...t,
              sources: t.sources.map((s) =>
                s.id !== sourceId
                  ? s
                  : { ...s, items: s.items.filter((it) => it.id !== item.id) }
              ),
            }
      )
    );
    setEditingItem(null);
  };

  const filteredSources = activeTopic
    ? activeTopic.sources.filter((s) => s.provider === selectedProvider)
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg-backdrop)] flex justify-center">
      <div className="safe-top safe-bottom w-full max-w-[440px] h-dvh bg-[var(--surface)] flex flex-col">
        {/* Sticky Top Bar */}
        <header className="shrink-0 flex h-13 items-center justify-between gap-2 px-4 border-b border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => {
              if (activeTopic) {
                setActiveTopicId(null);
                setAddingItem(false);
              } else {
                onClose();
              }
            }}
            aria-label={activeTopic ? 'Quay lại danh sách chủ đề' : 'Đóng Góc tự học'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--surface-pill)]"
          >
            {activeTopic ? <ArrowLeft className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </button>

          <h2 className="min-w-0 flex-1 truncate text-center text-[15.5px] font-bold tracking-[-0.015em] text-[var(--ink)]">
            {activeTopic ? activeTopic.name : 'Góc tự học'}
          </h2>

          {activeTopic ? (
            <button
              type="button"
              onClick={() => {
                setNewItemProvider(selectedProvider);
                setAddingItem(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTopic((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Chủ đề</span>
            </button>
          )}
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pt-3 pb-8 space-y-3">
          {banner && (
            <div
              className={`rounded-xl px-3 py-2 text-[12px] font-medium ${
                banner.type === 'error'
                  ? 'bg-[var(--red-bg)] text-[var(--red-ink)]'
                  : 'bg-[var(--green-bg)] text-[var(--green-ink)]'
              }`}
            >
              {banner.text}
            </div>
          )}

          {/* VIEW 1: TOPIC LIST */}
          {!activeTopic && (
            <>
              {/* Overall Progress Summary */}
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-secondary)]">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Tiến độ tự học</span>
                  </div>
                  <div className="text-[12px] font-bold text-[var(--ink)] tabular-nums">
                    {overallStats.done} / {overallStats.total} bài xong
                    {overallStats.doing > 0 && (
                      <span className="ml-1.5 font-semibold text-[var(--amber-ink)]">
                        · {overallStats.doing} đang làm
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                  <div
                    className="h-full bg-[var(--green-ink)] transition-all duration-300"
                    style={{
                      width: `${
                        overallStats.total > 0
                          ? (overallStats.done / overallStats.total) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                  PDF tự tải 1 lần lưu offline trên máy và mở thẳng bằng trình đọc PDF —
                  không mở tab rác trong Chrome.
                </p>
              </div>

              {/* Inline Add Topic Form */}
              {addingTopic && (
                <div className="rounded-xl border border-[var(--border-input)] bg-[var(--surface)] p-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={newTopicName}
                    onChange={(e) => setNewTopicName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddTopic();
                    }}
                    placeholder="Tên chủ đề (vd: Vật lý chất rắn)..."
                    className="flex-1 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddTopic}
                    className="rounded-xl bg-[var(--accent-bg)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)] shrink-0"
                  >
                    Tạo
                  </button>
                </div>
              )}

              {/* Topic Cards */}
              <div className="space-y-2.5">
                {topics.map((topic) => {
                  const prog = getTopicProgress(topic);
                  const pct = prog.total > 0 ? (prog.done / prog.total) * 100 : 0;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setActiveTopicId(topic.id)}
                      className="w-full text-left rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 space-y-2 active:scale-[0.99] transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14.5px] font-bold text-[var(--ink)] leading-snug">
                            {topic.name}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {topic.sources.map((s) => (
                              <span
                                key={s.id}
                                className="rounded-md bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)] border border-[var(--border-subtle)]"
                              >
                                {s.courseCode}
                              </span>
                            ))}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)] mt-0.5" />
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--progress-track)]">
                          <div
                            className="h-full bg-[var(--green-ink)] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[var(--ink-secondary)] tabular-nums shrink-0">
                          {prog.done}/{prog.total}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* VIEW 2: TOPIC DETAIL */}
          {activeTopic && (
            <>
              {/* Provider Switcher Pill (MIT | Cambridge | Tài liệu riêng) */}
              {availableProviders.length > 1 && (
                <div
                  className="grid gap-1 rounded-xl bg-[var(--surface-pill)] p-1"
                  style={{
                    gridTemplateColumns: `repeat(${availableProviders.length}, minmax(0, 1fr))`,
                  }}
                >
                  {availableProviders.map((prov) => {
                    const active = selectedProvider === prov;
                    return (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setSelectedProvider(prov)}
                        className={`rounded-lg py-1.5 text-[12px] font-semibold transition-all ${
                          active
                            ? 'bg-[var(--surface-elevated)] text-[var(--ink)] shadow-xs'
                            : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {PROVIDER_META[prov].shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Provider Role Hint */}
              <div className="flex items-center justify-between px-0.5 text-[11px] text-[var(--ink-muted)]">
                <span>
                  <strong className="text-[var(--ink-secondary)]">
                    {PROVIDER_META[selectedProvider].label}
                  </strong>{' '}
                  · {PROVIDER_META[selectedProvider].badge}
                </span>
              </div>

              {/* Sources under Selected Provider */}
              <div className="space-y-4">
                {filteredSources.map((source) => {
                  const prog = getSourceProgress(source);
                  return (
                    <section
                      key={source.id}
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 space-y-2.5"
                    >
                      {/* Source Header */}
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="rounded-md bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink-strong)] border border-[var(--border-subtle)]">
                                {source.courseCode}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  source.hasSolutions
                                    ? 'bg-[var(--green-bg)] text-[var(--green-ink)]'
                                    : 'bg-[var(--surface-pill)] text-[var(--ink-muted)]'
                                }`}
                              >
                                {source.hasSolutions ? 'Có đáp án' : 'Đề mở'}
                              </span>
                              <span className="text-[11px] font-bold text-[var(--ink-secondary)] tabular-nums">
                                {prog.done}/{prog.total}
                              </span>
                            </div>
                            <div className="mt-1 text-[13px] font-bold text-[var(--ink)] leading-snug">
                              {source.courseTitle}
                            </div>
                          </div>

                          {source.courseUrl && (
                            <button
                              type="button"
                              onClick={() => handleOpenCoursePage(source)}
                              disabled={openingKey === `course-${source.id}`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--surface-elevated)] px-2 py-1 text-[10.5px] font-semibold text-[var(--ink-secondary)] border border-[var(--border-subtle)]"
                            >
                              {openingKey === `course-${source.id}` ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <ExternalLink className="h-3 w-3" />
                              )}
                              <span>Trang môn</span>
                            </button>
                          )}
                        </div>

                        {source.matchNote && (
                          <p className="text-[11.5px] text-[var(--ink-secondary)] leading-relaxed">
                            {source.matchNote}
                          </p>
                        )}
                      </div>

                      {/* Items List */}
                      {source.items.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--border-input)] py-4 text-center text-[11.5px] text-[var(--ink-muted)]">
                          Chưa có tài liệu nào. Bấm <strong>+ Thêm</strong> ở góc trên để
                          chọn PDF trên máy hoặc dán link.
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl bg-[var(--surface-elevated)]">
                          {source.items.map((item) => {
                            const probCacheKey =
                              item.localFileName || getDocCacheKey(item.id, 'problem');
                            const isProbCached = cachedFiles.has(probCacheKey);
                            const solCacheKey = getDocCacheKey(item.id, 'solution');
                            const isSolCached = cachedFiles.has(solCacheKey);

                            const isOpeningProb = openingKey === `${item.id}-problem`;
                            const isOpeningSol = openingKey === `${item.id}-solution`;

                            return (
                              <div
                                key={item.id}
                                className="px-2.5 py-2.5 flex items-start gap-2"
                              >
                                {/* 1-tap Status Cycle Button */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCycleStatus(activeTopic.id, source.id, item.id)
                                  }
                                  title={`Trạng thái: ${STATUS_META[item.status].label} (chạm để đổi)`}
                                  className="mt-0.5 shrink-0 p-0.5 rounded-full active:scale-90 transition-transform"
                                >
                                  {item.status === 'done' ? (
                                    <CheckCircle2 className="h-4.5 w-4.5 text-[var(--green-ink)]" />
                                  ) : item.status === 'doing' ? (
                                    <Clock className="h-4.5 w-4.5 text-[var(--amber-ink)]" />
                                  ) : (
                                    <Circle className="h-4.5 w-4.5 text-[var(--ink-faint)]" />
                                  )}
                                </button>

                                {/* Title + Offline indicator + Note */}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className={`text-[12.5px] font-semibold leading-snug ${
                                        item.status === 'done'
                                          ? 'text-[var(--ink-muted)] line-through'
                                          : 'text-[var(--ink)]'
                                      }`}
                                    >
                                      {item.title}
                                    </span>
                                    {(isProbCached || isSolCached) && (
                                      <span className="rounded bg-[var(--green-bg)] px-1 py-0.2 text-[9px] font-bold text-[var(--green-ink)]">
                                        Offline
                                      </span>
                                    )}
                                  </div>

                                  {item.note && (
                                    <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)] leading-snug">
                                      {item.note}
                                    </div>
                                  )}
                                </div>

                                {/* Action Buttons: Đề / Đáp án / Sửa */}
                                <div className="flex items-center gap-1 shrink-0">
                                  {(item.problemUrl || item.localFileName) && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenDoc(item, 'problem')}
                                      disabled={isOpeningProb}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-pill)] px-2 py-1 text-[11px] font-semibold text-[var(--ink)] active:scale-[0.96]"
                                    >
                                      {isOpeningProb ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <FileText className="h-3 w-3" />
                                      )}
                                      <span>{item.localFileName ? 'PDF' : 'Đề'}</span>
                                    </button>
                                  )}

                                  {item.solutionUrl && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenDoc(item, 'solution')}
                                      disabled={isOpeningSol}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--green-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--green-ink)] active:scale-[0.96]"
                                    >
                                      {isOpeningSol ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : null}
                                      <span>Đáp án</span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingItem({
                                        topicId: activeTopic.id,
                                        sourceId: source.id,
                                        item: { ...item },
                                      })
                                    }
                                    aria-label="Ghi chú và sửa mục"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-pill)] hover:text-[var(--ink)]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>

              {/* Delete Custom Topic Footer */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDeleteTopic(activeTopic.id)}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11.5px] font-medium text-[var(--ink-muted)] hover:bg-[var(--red-bg)] hover:text-[var(--red-strong)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa chủ đề này</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* ADD ITEM BOTTOM SHEET */}
        {addingItem && activeTopic && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
            onClick={() => setAddingItem(false)}
          >
            <div
              className="w-full max-w-[440px] rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] p-5 space-y-3.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[15.5px] font-bold text-[var(--ink)]">
                  Thêm tài liệu / bài tập
                </h3>
                <button
                  type="button"
                  onClick={() => setAddingItem(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Provider pills */}
              <div className="grid grid-cols-3 gap-1.5">
                {(['other', 'mit', 'cambridge'] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setNewItemProvider(prov)}
                    className={`rounded-xl py-1.5 text-[12px] font-semibold transition-colors ${
                      newItemProvider === prov
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {PROVIDER_META[prov].shortLabel}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                placeholder="Tên bài tập / tài liệu (vd: David Tong Notes)..."
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
              />

              {/* Pick Local PDF from Device */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handlePickLocalPdf}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-input)] bg-[var(--surface-subtle)] py-2.5 text-[12.5px] font-semibold text-[var(--ink)] active:scale-[0.99]"
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>
                    {newItemLocalLabel
                      ? `Đã chọn: ${newItemLocalLabel}`
                      : 'Chọn file PDF có sẵn trên máy'}
                  </span>
                </button>
              </div>

              {/* Or paste PDF URLs */}
              <div className="space-y-2">
                <input
                  type="url"
                  value={newItemProblemUrl}
                  onChange={(e) => setNewItemProblemUrl(e.target.value)}
                  placeholder="Hoặc dán link PDF đề bài (tùy chọn)"
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
                <input
                  type="url"
                  value={newItemSolutionUrl}
                  onChange={(e) => setNewItemSolutionUrl(e.target.value)}
                  placeholder="Link PDF đáp án (tùy chọn)"
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddingItem(false)}
                  className="rounded-xl bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-semibold text-[var(--ink-secondary)]"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)]"
                >
                  Lưu mục
                </button>
              </div>
            </div>
          </div>
        )}

        {/* EDIT ITEM & NOTE SHEET */}
        {editingItem && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
            onClick={() => setEditingItem(null)}
          >
            <div
              className="w-full max-w-[440px] rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] p-5 space-y-3.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[15.5px] font-bold text-[var(--ink)]">
                  Ghi chú & chỉnh sửa
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                  Tên mục
                </label>
                <input
                  type="text"
                  value={editingItem.item.title}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, title: e.target.value },
                    })
                  }
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] font-semibold text-[var(--ink)] outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                  Ghi chú ngắn (vd: kẹt câu 4b, xem lại chương 3)
                </label>
                <textarea
                  rows={2}
                  value={editingItem.item.note}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, note: e.target.value },
                    })
                  }
                  placeholder="Ghi lại câu đang bí hoặc ý chính cần nhớ..."
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                  Link đề bài / đáp án (tùy chọn)
                </label>
                <input
                  type="url"
                  value={editingItem.item.problemUrl ?? ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, problemUrl: e.target.value },
                    })
                  }
                  placeholder="Link PDF đề bài"
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
                <input
                  type="url"
                  value={editingItem.item.solutionUrl ?? ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, solutionUrl: e.target.value },
                    })
                  }
                  placeholder="Link PDF đáp án"
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() =>
                    handleDeleteItem(
                      editingItem.topicId,
                      editingItem.sourceId,
                      editingItem.item
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--red-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--red-strong)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="rounded-xl bg-[var(--surface-pill)] px-3.5 py-2 text-[12px] font-semibold text-[var(--ink-secondary)]"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEditedItem}
                    className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[12px] font-semibold text-[var(--accent-ink)]"
                  >
                    Lưu
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
