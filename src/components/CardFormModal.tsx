import React, { useEffect, useState } from 'react';
import { Camera, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  FIELD_LIMITS,
  FOLLOWUP_LABELS,
  INTENT_SHORT_LABELS,
  type BusinessCard,
  type CustomerCategory,
  type Exhibition,
  type FollowUpStatus,
  type IntentLevel,
} from '../types';
import type { BusinessCardInput } from '../lib/firebase';
import { deletePhotoRef, savePhotoFile } from '../lib/photoStore';
import { PhotoFrame } from './PhotoFrame';
import { VoiceDictationButton } from './VoiceDictationButton';

interface CardFormModalProps {
  open: boolean;
  editing: BusinessCard | null;
  exhibitions: Exhibition[];
  defaultExhibitionId: string;
  onClose: () => void;
  onSave: (input: BusinessCardInput, existingId?: string) => Promise<void>;
  onRequestNewExhibition: () => void;
}

const NOTE_SNIPPETS = [
  '【询盘产品】',
  '【预计采购量】',
  '【核心痛点/要求】',
  '【下一步约定】',
];

export function CardFormModal({
  open,
  editing,
  exhibitions,
  defaultExhibitionId,
  onClose,
  onSave,
  onRequestNewExhibition,
}: CardFormModalProps) {
  const [exhibitionId, setExhibitionId] = useState('');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [wechat, setWechat] = useState('');
  const [website, setWebsite] = useState('');
  const [countryRegion, setCountryRegion] = useState('');
  const [boothNumber, setBoothNumber] = useState('');
  const [category, setCategory] = useState<CustomerCategory>('buyer');
  const [intentLevel, setIntentLevel] = useState<IntentLevel>('A');
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>('pending');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [conversationSummary, setConversationSummary] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [cardFrontPhotoRef, setCardFrontPhotoRef] = useState('');
  const [cardBackPhotoRef, setCardBackPhotoRef] = useState('');
  const [groupPhotoRefs, setGroupPhotoRefs] = useState<string[]>([]);

  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTagDraft('');
    if (editing) {
      setExhibitionId(editing.exhibitionId);
      setName(editing.name);
      setCompany(editing.company);
      setTitle(editing.title);
      setPhone(editing.phone);
      setEmail(editing.email);
      setWechat(editing.wechat);
      setWebsite(editing.website);
      setCountryRegion(editing.countryRegion);
      setBoothNumber(editing.boothNumber);
      setCategory(editing.category);
      setIntentLevel(editing.intentLevel);
      setFollowUpStatus(editing.followUpStatus);
      setNextFollowUpDate(editing.nextFollowUpDate);
      setConversationSummary(editing.conversationSummary);
      setTags(editing.tags);
      setCardFrontPhotoRef(editing.cardFrontPhotoRef);
      setCardBackPhotoRef(editing.cardBackPhotoRef);
      setGroupPhotoRefs(editing.groupPhotoRefs);
    } else {
      const initialExpo =
        defaultExhibitionId && exhibitions.some((e) => e.id === defaultExhibitionId)
          ? defaultExhibitionId
          : exhibitions[0]?.id || '';
      const threeDaysLater = new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 10);
      setExhibitionId(initialExpo);
      setName('');
      setCompany('');
      setTitle('');
      setPhone('');
      setEmail('');
      setWechat('');
      setWebsite('');
      setCountryRegion('');
      setBoothNumber('');
      setCategory('buyer');
      setIntentLevel('A');
      setFollowUpStatus('pending');
      setNextFollowUpDate(threeDaysLater);
      setConversationSummary('');
      setTags([]);
      setCardFrontPhotoRef('');
      setCardBackPhotoRef('');
      setGroupPhotoRefs([]);
    }
  }, [open, editing, defaultExhibitionId, exhibitions]);

  if (!open) return null;

  const handleSinglePhotoUpload = async (
    slot: 'front' | 'back',
    files: FileList | null
  ) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingSlot(slot);
    setError(null);
    try {
      const ref = await savePhotoFile(file);
      if (slot === 'front') setCardFrontPhotoRef(ref);
      else setCardBackPhotoRef(ref);
    } catch (err) {
      setError(err instanceof Error ? err.message : '照片处理失败');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleGroupPhotosUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = FIELD_LIMITS.groupPhotosMaxCount - groupPhotoRefs.length;
    if (remaining <= 0) {
      setError(`每位客户最多保存 ${FIELD_LIMITS.groupPhotosMaxCount} 张合影照片`);
      return;
    }
    setUploadingSlot('group');
    setError(null);
    try {
      const selected = Array.from(files).slice(0, remaining);
      const uploaded: string[] = [];
      for (const file of selected) {
        const ref = await savePhotoFile(file);
        uploaded.push(ref);
      }
      setGroupPhotoRefs((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : '合影上传失败');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRemoveGroupPhoto = async (ref: string) => {
    setGroupPhotoRefs((prev) => prev.filter((item) => item !== ref));
    if (!editing?.groupPhotoRefs.includes(ref)) {
      await deletePhotoRef(ref);
    }
  };

  const handleAddTag = () => {
    const cleaned = tagDraft.trim().slice(0, FIELD_LIMITS.tagMaxLength);
    if (!cleaned) return;
    if (tags.length >= FIELD_LIMITS.tagsMaxCount) {
      setError(`最多添加 ${FIELD_LIMITS.tagsMaxCount} 个标签`);
      return;
    }
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagDraft('');
  };

  const insertSnippet = (snippet: string) => {
    setConversationSummary((prev) => {
      const prefix = prev.trim() ? `${prev.trim()}\n` : '';
      return `${prefix}${snippet} `;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exhibitionId) {
      setError('请先选择或创建一个所属展会');
      return;
    }
    if (!name.trim() || !company.trim()) {
      setError('请填写客户姓名与公司名称');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          exhibitionId,
          name,
          company,
          title,
          phone,
          email,
          wechat,
          website,
          countryRegion,
          boothNumber,
          category,
          intentLevel,
          followUpStatus,
          nextFollowUpDate,
          conversationSummary,
          tags,
          cardFrontPhotoRef,
          cardBackPhotoRef,
          groupPhotoRefs,
        },
        editing?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存客户名片失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/55 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editing ? '编辑客户名片' : '录入新客户名片'}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 my-auto max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? `编辑名片 · ${editing.name}` : '录入展会客户名片'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              支持拍照上传名片正反面与客户合影，并同步记录现场交谈内容
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="关闭窗口"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Business Card Scans & Group Photos */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">01. 名片拍照与客户合影</h3>
              <span className="text-xs text-slate-500">自动压缩保存至本机高速相册</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Card Front */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>名片正面</span>
                  {cardFrontPhotoRef && (
                    <button
                      type="button"
                      onClick={() => setCardFrontPhotoRef('')}
                      className="text-red-600 hover:underline"
                    >
                      移除
                    </button>
                  )}
                </div>
                {cardFrontPhotoRef ? (
                  <PhotoFrame
                    photoRef={cardFrontPhotoRef}
                    alt="名片正面"
                    className="w-full h-36"
                  />
                ) : (
                  <label className="h-36 border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 rounded-lg flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors text-slate-500">
                    <Camera className="w-5 h-5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-700">
                      {uploadingSlot === 'front' ? '正在压缩图片...' : '拍摄或上传名片正面'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => handleSinglePhotoUpload('front', e.target.files)}
                    />
                  </label>
                )}
              </div>

              {/* Card Back */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>名片反面（可选）</span>
                  {cardBackPhotoRef && (
                    <button
                      type="button"
                      onClick={() => setCardBackPhotoRef('')}
                      className="text-red-600 hover:underline"
                    >
                      移除
                    </button>
                  )}
                </div>
                {cardBackPhotoRef ? (
                  <PhotoFrame
                    photoRef={cardBackPhotoRef}
                    alt="名片反面"
                    className="w-full h-36"
                  />
                ) : (
                  <label className="h-36 border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 rounded-lg flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors text-slate-500">
                    <Upload className="w-5 h-5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-700">
                      {uploadingSlot === 'back' ? '正在压缩图片...' : '上传名片反面或二维码'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => handleSinglePhotoUpload('back', e.target.files)}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Client Group Photos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  与客户合影照片（{groupPhotoRefs.length} / {FIELD_LIMITS.groupPhotosMaxCount}）
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer transition-colors whitespace-nowrap">
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingSlot === 'group' ? '处理中...' : '添加客户合影'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => handleGroupPhotosUpload(e.target.files)}
                  />
                </label>
              </div>
              {groupPhotoRefs.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {groupPhotoRefs.map((ref, idx) => (
                    <div key={`${ref}_${idx}`} className="relative group">
                      <PhotoFrame
                        photoRef={ref}
                        alt={`客户合影 ${idx + 1}`}
                        className="w-full h-24"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveGroupPhoto(ref)}
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-900/75 text-white hover:bg-red-600 transition-colors"
                        aria-label="删除合影"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-2">
                  尚未上传合影。展位现场随手拍张合影，展后发邮件回访更容易唤起客户记忆。
                </p>
              )}
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Section 2: Contact Info & Exhibition */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">02. 客户基本资料与展会归属</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    所属展会 <span className="text-red-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={onRequestNewExhibition}
                    className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                  >
                    + 新建展会分组
                  </button>
                </div>
                <select
                  required
                  value={exhibitionId}
                  onChange={(e) => setExhibitionId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {exhibitions.length === 0 && <option value="">请先新建展会分组</option>}
                  {exhibitions.map((expo) => (
                    <option key={expo.id} value={expo.id}>
                      {expo.name} {expo.location ? `(${expo.location})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  客户姓名 <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.cardName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：张明远"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  职位 / 头衔
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.title}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：采购总监 / 总经理"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  公司 / 机构名称 <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.company}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="例如：华南智造机电有限公司"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  手机 / 联系电话
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.phone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+86 138 0000 0000"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  电子邮箱
                </label>
                <input
                  type="email"
                  maxLength={FIELD_LIMITS.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="例如：zhang@gongsi.com"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  微信 / 社交账号
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.wechat}
                  value={wechat}
                  onChange={(e) => setWechat(e.target.value)}
                  placeholder="微信号或其他常用社交账号"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  国家 / 地区
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.countryRegion}
                  value={countryRegion}
                  onChange={(e) => setCountryRegion(e.target.value)}
                  placeholder="例如：中国 · 深圳 / 德国 · 慕尼黑"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  展位号 / 碰面地点
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.boothNumber}
                  value={boothNumber}
                  onChange={(e) => setBoothNumber(e.target.value)}
                  placeholder="例如：B2馆 C15 / 晚宴"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  公司官网
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.website}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="例如：www.gongsi.com"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Section 3: Categorization & Follow-up */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">03. 意向分级与跟进安排</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  意向等级
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['A', 'B', 'C'] as IntentLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setIntentLevel(level)}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        intentLevel === level
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {INTENT_SHORT_LABELS[level]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  客户分类
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CustomerCategory)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {(Object.keys(CATEGORY_LABELS) as CustomerCategory[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  当前跟进状态
                </label>
                <select
                  value={followUpStatus}
                  onChange={(e) => setFollowUpStatus(e.target.value as FollowUpStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {(
                    ['pending', 'sent_info', 'sent_sample', 'quoting', 'closed'] as FollowUpStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {FOLLOWUP_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  下次跟进提醒日期
                </label>
                <input
                  type="date"
                  value={nextFollowUpDate}
                  onChange={(e) => setNextFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            {/* Custom Tags */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                自定义业务标签（最多 {FIELD_LIMITS.tagsMaxCount} 个，按回车添加）
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.tagMaxLength}
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="例如：储能线束、需寄样品、德国渠道"
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加
                </button>
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5 text-xs text-slate-700">
                  {tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1 font-medium">
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                        className="text-slate-400 hover:text-red-600"
                        aria-label={`移除标签 ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Section 4: Conversation Summary */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">04. 现场交谈内容与需求摘要</h3>
              <VoiceDictationButton
                onTranscript={(text) =>
                  setConversationSummary((prev) => (prev ? `${prev} ${text}` : text))
                }
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {NOTE_SNIPPETS.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => insertSnippet(snippet)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  + {snippet}
                </button>
              ))}
            </div>

            <textarea
              rows={5}
              maxLength={FIELD_LIMITS.conversationSummary}
              value={conversationSummary}
              onChange={(e) => setConversationSummary(e.target.value)}
              placeholder="记录客户感兴趣的产品型号、预计采购量、价格预期、交期要求以及后续需要寄送的资料或样品..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 leading-relaxed"
            />
          </section>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(uploadingSlot)}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {saving ? '保存中...' : editing ? '保存修改' : '保存客户名片'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
