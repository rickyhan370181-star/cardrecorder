import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Camera,
  Check,
  Copy,
  Download,
  Edit3,
  Globe,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageSquarePlus,
  Phone,
  Trash2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  CATEGORY_LABELS,
  FIELD_LIMITS,
  FOLLOWUP_LABELS,
  INTENT_LABELS,
  QUICK_NOTE_HIGHLIGHTS,
  SCENARIO_LABELS,
  type BusinessCard,
  type ConversationNote,
  type Exhibition,
  type FollowUpStatus,
  type NoteScenario,
} from '../types';
import {
  buildNoteCreatePayload,
  db,
  generateSafeId,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  createLocalNote,
  deleteLocalNote,
  loadLocalNotesByCard,
} from '../lib/localStore';
import { capturePhotoFiles, type PhotoCaptureSource } from '../lib/cameraCapture';
import { deletePhotoRef, savePhotoFile } from '../lib/photoStore';
import { downloadVCard } from '../lib/exportExcel';
import { PhotoFrame } from './PhotoFrame';
import { VoiceDictationButton } from './VoiceDictationButton';

interface CardDetailDrawerProps {
  card: BusinessCard | null;
  exhibition: Exhibition | undefined;
  ownerId: string;
  storageMode: 'local' | 'cloud';
  onClose: () => void;
  onEdit: (card: BusinessCard) => void;
  onDelete: (cardId: string) => Promise<void>;
  onUpdateFollowUp: (cardId: string, status: FollowUpStatus, nextDate: string) => Promise<void>;
  onUpdatePhotos: (
    cardId: string,
    frontRef: string,
    backRef: string,
    groupRefs: string[]
  ) => Promise<void>;
  onPreviewPhoto: (url: string, caption: string) => void;
}

function formatNoteTime(ts: ConversationNote['createdAt']): string {
  if (!ts) return '刚刚';
  try {
    const d = ts.toDate();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export function CardDetailDrawer({
  card,
  exhibition,
  ownerId,
  storageMode,
  onClose,
  onEdit,
  onDelete,
  onUpdateFollowUp,
  onUpdatePhotos,
  onPreviewPhoto,
}: CardDetailDrawerProps) {
  const [notes, setNotes] = useState<ConversationNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [scenario, setScenario] = useState<NoteScenario>('followup');
  const [noteContent, setNoteContent] = useState('');
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([]);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadNotes = useCallback(async () => {
    if (!card || !ownerId) return;
    if (storageMode === 'local') {
      setNotes(loadLocalNotesByCard(card.id));
      setLoadingNotes(false);
      return;
    }
    setLoadingNotes(true);
    const path = `cards/${card.id}/notes`;
    try {
      const q = query(
        collection(db, 'cards', card.id, 'notes'),
        where('ownerId', '==', ownerId),
        limit(50)
      );
      const snap = await getDocs(q);
      const loaded = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationNote, 'id'>) }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return tb - ta;
        });
      setNotes(loaded);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    } finally {
      setLoadingNotes(false);
    }
  }, [card, ownerId, storageMode]);

  useEffect(() => {
    if (!card) return;
    setConfirmDelete(false);
    setConfirmArchive(false);
    setActionError(null);
    setNoteContent('');
    setSelectedHighlights([]);
    loadNotes();
  }, [card, loadNotes]);

  useEffect(() => {
    if (!card) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [card, onClose]);

  if (!card) return null;

  const isArchived = card.followUpStatus === 'archived';

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const toggleHighlight = (item: string) => {
    setSelectedHighlights((prev) =>
      prev.includes(item)
        ? prev.filter((x) => x !== item)
        : prev.length < FIELD_LIMITS.highlightsMaxCount
          ? [...prev, item]
          : prev
    );
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setSubmittingNote(true);
    setActionError(null);
    if (storageMode === 'local') {
      createLocalNote(card.id, {
        scenario,
        content: noteContent,
        highlights: selectedHighlights,
      });
      setNoteContent('');
      setSelectedHighlights([]);
      setNotes(loadLocalNotesByCard(card.id));
      setSubmittingNote(false);
      return;
    }
    const noteId = generateSafeId('note');
    const path = `cards/${card.id}/notes/${noteId}`;
    try {
      const payload = buildNoteCreatePayload(ownerId, card.id, {
        scenario,
        content: noteContent,
        highlights: selectedHighlights,
      });
      await setDoc(doc(db, 'cards', card.id, 'notes', noteId), payload);
      setNoteContent('');
      setSelectedHighlights([]);
      await loadNotes();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (storageMode === 'local') {
      deleteLocalNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      return;
    }
    const path = `cards/${card.id}/notes/${noteId}`;
    try {
      await deleteDoc(doc(db, 'cards', card.id, 'notes', noteId));
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAppendGroupPhoto = async (source: PhotoCaptureSource) => {
    if (isArchived) return;
    const remaining = FIELD_LIMITS.groupPhotosMaxCount - card.groupPhotoRefs.length;
    if (remaining <= 0) {
      setActionError(`每位客户最多保存 ${FIELD_LIMITS.groupPhotosMaxCount} 张合影照片`);
      return;
    }
    setUploadingPhoto(true);
    setActionError(null);
    try {
      const files = await capturePhotoFiles(source, { multiple: source === 'gallery' });
      if (files.length === 0) return;
      const added: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const ref = await savePhotoFile(file);
        added.push(ref);
      }
      await onUpdatePhotos(
        card.id,
        card.cardFrontPhotoRef,
        card.cardBackPhotoRef,
        [...card.groupPhotoRefs, ...added]
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '合影上传失败');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveGroupPhoto = async (ref: string) => {
    if (isArchived) return;
    const nextRefs = card.groupPhotoRefs.filter((r) => r !== ref);
    await onUpdatePhotos(card.id, card.cardFrontPhotoRef, card.cardBackPhotoRef, nextRefs);
    await deletePhotoRef(ref);
  };

  const handleStatusChange = async (nextStatus: FollowUpStatus) => {
    if (isArchived) return;
    await onUpdateFollowUp(card.id, nextStatus, card.nextFollowUpDate);
  };

  const handleDateChange = async (nextDate: string) => {
    if (isArchived) return;
    await onUpdateFollowUp(card.id, card.followUpStatus, nextDate);
  };

  const handleArchiveCard = async () => {
    await onUpdateFollowUp(card.id, 'archived', '');
    setConfirmArchive(false);
  };

  const handleDeleteCard = async () => {
    await onDelete(card.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/45 flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`客户详情：${card.name}`}
    >
      <aside
        className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1 flex-wrap">
              <span
                className={`font-semibold ${
                  card.intentLevel === 'A'
                    ? 'text-green-700'
                    : card.intentLevel === 'B'
                      ? 'text-amber-700'
                      : 'text-slate-600'
                }`}
              >
                {INTENT_LABELS[card.intentLevel]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[card.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{exhibition?.name || '未分组展会'}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 truncate">
              {card.name}
              {card.title && (
                <span className="text-sm font-normal text-slate-500 ml-2">{card.title}</span>
              )}
            </h2>
            <p className="text-sm text-slate-700 mt-0.5 truncate">{card.company}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => downloadVCard(card, exhibition?.name)}
              title="保存到手机通讯录"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              存通讯录
            </button>
            {!isArchived && (
              <button
                type="button"
                onClick={() => onEdit(card)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                编辑
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              aria-label="关闭详情"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {isArchived && (
            <div className="bg-slate-100 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-700">
              该名片已处于「已归档锁定」只读状态，历史联系信息、照片与交谈记录均已冻结保存。
            </div>
          )}

          {/* Contact Information Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-5 border-b border-slate-200 text-sm">
            <div className="flex items-center justify-between gap-2 py-1.5">
              <div className="flex items-center gap-2 min-w-0 text-slate-700">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="font-mono tabular-nums truncate">
                  {card.phone || '未填写电话'}
                </span>
              </div>
              {card.phone && (
                <button
                  type="button"
                  onClick={() => handleCopy('phone', card.phone)}
                  className="text-xs text-slate-500 hover:text-blue-700 inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'phone' ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5">
              <div className="flex items-center gap-2 min-w-0 text-slate-700">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                {card.email ? (
                  <a
                    href={`mailto:${card.email}`}
                    className="font-mono text-xs sm:text-sm text-blue-700 hover:underline truncate"
                  >
                    {card.email}
                  </a>
                ) : (
                  <span className="text-slate-400">未填写邮箱</span>
                )}
              </div>
              {card.email && (
                <button
                  type="button"
                  onClick={() => handleCopy('email', card.email)}
                  className="text-xs text-slate-500 hover:text-blue-700 inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'email' ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5">
              <div className="flex items-center gap-2 min-w-0 text-slate-700">
                <span className="text-xs font-medium text-slate-400 shrink-0">微信/社交</span>
                <span className="truncate">{card.wechat || '未填写'}</span>
              </div>
              {card.wechat && (
                <button
                  type="button"
                  onClick={() => handleCopy('wechat', card.wechat)}
                  className="text-xs text-slate-500 hover:text-blue-700 inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'wechat' ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 py-1.5 text-slate-700 min-w-0">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">
                {[card.countryRegion, card.boothNumber].filter(Boolean).join(' · ') || '未填写地区/展位'}
              </span>
            </div>

            {card.website && (
              <div className="sm:col-span-2 flex items-center gap-2 py-1 text-slate-700 min-w-0">
                <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                <a
                  href={
                    card.website.startsWith('http://') || card.website.startsWith('https://')
                      ? card.website
                      : `https://${card.website}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs text-blue-700 hover:underline truncate"
                >
                  {card.website}
                </a>
              </div>
            )}

            {card.tags.length > 0 && (
              <div className="sm:col-span-2 pt-1 text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                {card.tags.map((tag) => (
                  <span key={tag} className="text-slate-700 font-medium">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Follow-up Pipeline Controls */}
          <section className="space-y-3 pb-5 border-b border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">跟进进度与提醒</h3>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-500" htmlFor="drawer-next-date">
                  下次跟进：
                </label>
                <input
                  id="drawer-next-date"
                  type="date"
                  disabled={isArchived}
                  value={card.nextFollowUpDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {(['pending', 'sent_info', 'sent_sample', 'quoting', 'closed'] as FollowUpStatus[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isArchived}
                    onClick={() => handleStatusChange(st)}
                    className={`flex-1 min-w-[78px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      card.followUpStatus === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    } disabled:opacity-60`}
                  >
                    {FOLLOWUP_LABELS[st]}
                  </button>
                )
              )}
            </div>
          </section>

          {/* Photos: Business Card Scans + Client Group Photos */}
          <section className="space-y-4 pb-5 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                名片影像与客户合影（
                {(card.cardFrontPhotoRef ? 1 : 0) +
                  (card.cardBackPhotoRef ? 1 : 0) +
                  card.groupPhotoRefs.length}
                ）
              </h3>
              {!isArchived && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => handleAppendGroupPhoto('camera')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {uploadingPhoto ? '正在保存...' : '拍照合影'}
                  </button>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => handleAppendGroupPhoto('gallery')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    相册选择
                  </button>
                </div>
              )}
            </div>

            {(card.cardFrontPhotoRef || card.cardBackPhotoRef) && (
              <div>
                <p className="text-xs text-slate-500 mb-2">名片正反面扫描</p>
                <div className="grid grid-cols-2 gap-3">
                  {card.cardFrontPhotoRef && (
                    <PhotoFrame
                      photoRef={card.cardFrontPhotoRef}
                      alt={`${card.name} 名片正面`}
                      className="w-full h-36"
                      showZoomHint
                      onClick={(url) => onPreviewPhoto(url, `${card.name} · ${card.company}（名片正面）`)}
                    />
                  )}
                  {card.cardBackPhotoRef && (
                    <PhotoFrame
                      photoRef={card.cardBackPhotoRef}
                      alt={`${card.name} 名片反面`}
                      className="w-full h-36"
                      showZoomHint
                      onClick={(url) => onPreviewPhoto(url, `${card.name} · ${card.company}（名片反面）`)}
                    />
                  )}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs text-slate-500 mb-2">
                与客户合影照片（{card.groupPhotoRefs.length} / {FIELD_LIMITS.groupPhotosMaxCount}）
              </p>
              {card.groupPhotoRefs.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {card.groupPhotoRefs.map((ref, idx) => (
                    <div key={`${ref}_${idx}`} className="relative group">
                      <PhotoFrame
                        photoRef={ref}
                        alt={`${card.name} 合影 ${idx + 1}`}
                        className="w-full h-32"
                        showZoomHint
                        onClick={(url) =>
                          onPreviewPhoto(
                            url,
                            `与 ${card.name}（${card.company}）合影 #${idx + 1}`
                          )
                        }
                      />
                      {!isArchived && (
                        <button
                          type="button"
                          onClick={() => handleRemoveGroupPhoto(ref)}
                          className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-900/75 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600 transition-all"
                          aria-label="移除该合影"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  暂无客户合影。点击右上角「追加客户合影」即可上传或现场拍照留存。
                </p>
              )}
            </div>
          </section>

          {/* Core Conversation Summary */}
          <section className="space-y-2 pb-5 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">核心交谈摘要</h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {card.conversationSummary || '尚未填写现场交谈摘要，点击右上角「编辑」补充。'}
            </p>
          </section>

          {/* Conversation Timeline Log */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                交谈与跟进时间线（<span className="font-mono tabular-nums">{notes.length}</span>）
              </h3>
              <VoiceDictationButton
                disabled={isArchived}
                onTranscript={(text) =>
                  setNoteContent((prev) => (prev ? `${prev} ${text}` : text))
                }
              />
            </div>

            {!isArchived && (
              <form
                onSubmit={handleAddNote}
                className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={scenario}
                    onChange={(e) => setScenario(e.target.value as NoteScenario)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  >
                    {(Object.keys(SCENARIO_LABELS) as NoteScenario[]).map((sc) => (
                      <option key={sc} value={sc}>
                        {SCENARIO_LABELS[sc]}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-500">支持语音速记或快捷要点标记</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_NOTE_HIGHLIGHTS.map((item) => {
                    const active = selectedHighlights.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleHighlight(item)}
                        className={`px-2 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.noteContent}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="记下本次沟通的新进展、报价反馈、样品快递单号或客户关切点..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingNote || !noteContent.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    {submittingNote ? '提交中...' : '新增交谈记录'}
                  </button>
                </div>
              </form>
            )}

            {actionError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {actionError}
              </p>
            )}

            {loadingNotes ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-16 bg-slate-100 animate-pulse rounded-lg" />
                ))}
              </div>
            ) : notes.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                暂无额外跟进时间线记录，可随时在上方追加每次回访详情。
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {notes.map((note) => (
                  <div key={note.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-800">
                          {SCENARIO_LABELS[note.scenario]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatNoteTime(note.createdAt)}
                        </span>
                        {note.highlights.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700">
                              {note.highlights.join(' / ')}
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="text-slate-400 hover:text-red-600 p-1 transition-colors"
                        aria-label="删除此条记录"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Footer Danger / Archive Controls */}
          <section className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              {!isArchived &&
                (confirmArchive ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleArchiveCard}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-slate-900 rounded-lg whitespace-nowrap"
                    >
                      确认归档锁定（不可再改）
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmArchive(false)}
                      className="px-2 py-1.5 text-xs text-slate-600"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmArchive(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    归档锁定
                  </button>
                ))}
            </div>

            <div>
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeleteCard}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
                  >
                    确认永久删除名片
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1.5 text-xs text-slate-600"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除名片
                </button>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
