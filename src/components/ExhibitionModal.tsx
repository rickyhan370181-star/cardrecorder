import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { FIELD_LIMITS, type Exhibition } from '../types';
import type { ExhibitionInput } from '../lib/firebase';

interface ExhibitionModalProps {
  open: boolean;
  editing: Exhibition | null;
  cardCountInExhibition?: number;
  onClose: () => void;
  onSave: (input: ExhibitionInput, existingId?: string) => Promise<void>;
  onDelete?: (exhibitionId: string) => Promise<void>;
}

export function ExhibitionModal({
  open,
  editing,
  cardCountInExhibition = 0,
  onClose,
  onSave,
  onDelete,
}: ExhibitionModalProps) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [boothNumber, setBoothNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (editing) {
      setName(editing.name);
      setLocation(editing.location);
      setStartDate(editing.startDate);
      setEndDate(editing.endDate);
      setBoothNumber(editing.boothNumber);
      setNotes(editing.notes);
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setName('');
      setLocation('');
      setStartDate(today);
      setEndDate('');
      setBoothNumber('');
      setNotes('');
    }
  }, [open, editing]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('请输入展会名称');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(
        { name, location, startDate, endDate, boothNumber, notes },
        editing?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing || !onDelete) return;
    if (cardCountInExhibition > 0) {
      setError(`该展会下仍有 ${cardCountInExhibition} 张客户名片，请先将其移至其他展会或删除后再移除该展会。`);
      return;
    }
    setSaving(true);
    try {
      await onDelete(editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editing ? '编辑展会分组' : '新建展会分组'}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editing ? '编辑展会分组' : '新建展会分组'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              展会名称 <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.exhibitionName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：2026 秋季广交会 · 电子消费馆"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                举办城市 / 展馆
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.location}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="例如：上海新国际博览中心"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                我方展位号
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.boothNumber}
                value={boothNumber}
                onChange={(e) => setBoothNumber(e.target.value)}
                placeholder="例如：W3馆 B102"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                开始日期
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                结束日期
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              参展目标与备注
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.exhibitionNotes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="记录主推新品、参展同事分工或重点对接的客户方向..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-200">
            <div>
              {editing && onDelete && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDelete}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      确认删除展会
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 whitespace-nowrap"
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
                    删除展会
                  </button>
                )
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {saving ? '保存中...' : editing ? '保存修改' : '创建展会'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
