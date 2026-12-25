import { useEffect, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, X } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import type { BusinessCard, ConversationNote, Exhibition } from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { loadLocalNotesByCard } from '../lib/localStore';
import { exportCardsToExcel } from '../lib/exportExcel';

interface ExportExcelModalProps {
  open: boolean;
  ownerId: string;
  storageMode: 'local' | 'cloud';
  allCards: BusinessCard[];
  filteredCards: BusinessCard[];
  selectedCards: BusinessCard[];
  exhibitions: Exhibition[];
  activeExhibitionName?: string;
  onClose: () => void;
}

type ExportScope = 'filtered' | 'selected' | 'all';

export function ExportExcelModal({
  open,
  ownerId,
  storageMode,
  allCards,
  filteredCards,
  selectedCards,
  exhibitions,
  activeExhibitionName,
  onClose,
}: ExportExcelModalProps) {
  const [scope, setScope] = useState<ExportScope>('filtered');
  const [includeSummarySheet, setIncludeSummarySheet] = useState(true);
  const [includeTimelineSheet, setIncludeTimelineSheet] = useState(true);
  const [fileNamePrefix, setFileNamePrefix] = useState('展会名片客户汇总');
  const [exporting, setExporting] = useState(false);
  const [doneFileName, setDoneFileName] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDoneFileName(null);
    setScope(selectedCards.length > 0 ? 'selected' : 'filtered');
    setFileNamePrefix(
      activeExhibitionName ? `${activeExhibitionName}_客户名片表` : '展会名片客户汇总'
    );
  }, [open, selectedCards.length, activeExhibitionName]);

  if (!open) return null;

  const targetCards =
    scope === 'selected' ? selectedCards : scope === 'all' ? allCards : filteredCards;

  const handleExport = async () => {
    if (targetCards.length === 0) return;
    setExporting(true);
    setDoneFileName(null);
    try {
      const notesByCardId: Record<string, ConversationNote[]> = {};
      if (includeTimelineSheet) {
        if (storageMode === 'local') {
          for (const card of targetCards) {
            notesByCardId[card.id] = loadLocalNotesByCard(card.id);
          }
        } else {
          // Fetch conversation timeline entries for exported cards (bounded)
          const cardsToFetch = targetCards.slice(0, 80);
          await Promise.all(
            cardsToFetch.map(async (card) => {
              const path = `cards/${card.id}/notes`;
              try {
                const q = query(
                  collection(db, 'cards', card.id, 'notes'),
                  where('ownerId', '==', ownerId),
                  limit(30)
                );
                const snap = await getDocs(q);
                notesByCardId[card.id] = snap.docs
                  .map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationNote, 'id'>) }))
                  .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
              } catch (err) {
                handleFirestoreError(err, OperationType.LIST, path);
              }
            })
          );
        }
      }

      const generatedName = exportCardsToExcel({
        cards: targetCards,
        exhibitions,
        notesByCardId,
        includeSummarySheet,
        includeTimelineSheet,
        fileNamePrefix: fileNamePrefix.trim() || '展会名片客户汇总',
      });
      setDoneFileName(generatedName);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="一键导出 Excel 表格"
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">一键导出 Excel 表格</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="关闭导出弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Scope Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">导出客户范围</label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setScope('filtered')}
                className={`flex items-center justify-between px-3.5 py-2.5 text-sm rounded-lg border text-left transition-colors ${
                  scope === 'filtered'
                    ? 'border-blue-600 bg-blue-50/50 text-slate-900 font-medium'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>当前筛选视图中的客户</span>
                <span className="font-mono tabular-nums text-xs text-slate-600">
                  {filteredCards.length} 条
                </span>
              </button>

              {selectedCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScope('selected')}
                  className={`flex items-center justify-between px-3.5 py-2.5 text-sm rounded-lg border text-left transition-colors ${
                    scope === 'selected'
                      ? 'border-blue-600 bg-blue-50/50 text-slate-900 font-medium'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>已手动勾选的客户</span>
                  <span className="font-mono tabular-nums text-xs text-slate-600">
                    {selectedCards.length} 条
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setScope('all')}
                className={`flex items-center justify-between px-3.5 py-2.5 text-sm rounded-lg border text-left transition-colors ${
                  scope === 'all'
                    ? 'border-blue-600 bg-blue-50/50 text-slate-900 font-medium'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>全部展会下的所有名片</span>
                <span className="font-mono tabular-nums text-xs text-slate-600">
                  {allCards.length} 条
                </span>
              </button>
            </div>
          </div>

          {/* Worksheet Options */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-700">包含的工作表内容</label>
            <div className="text-xs text-slate-500">
              默认包含「客户名片与交谈明细」（含姓名、公司、职位、联系方式、意向等级、分类、标签、核心交谈记录及照片数量）。
            </div>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={includeSummarySheet}
                onChange={(e) => setIncludeSummarySheet(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>附带「展会汇总统计」工作表（按展会统计 A/B/C 意向与成交数）</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTimelineSheet}
                onChange={(e) => setIncludeTimelineSheet(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>附带「交谈记录时间线」工作表（完整导出每次跟进明细）</span>
            </label>
          </div>

          {/* File Name */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              导出文件名前缀
            </label>
            <input
              type="text"
              value={fileNamePrefix}
              onChange={(e) => setFileNamePrefix(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {doneFileName && (
            <div className="flex items-center gap-2 text-xs text-green-800 bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              <span className="truncate">已成功导出：{doneFileName}</span>
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              关闭
            </button>
            <button
              type="button"
              disabled={exporting || targetCards.length === 0}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {exporting ? '正在生成表格...' : `下载 Excel 表格（${targetCards.length} 条）`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
