import { ArrowRight, CalendarClock, CheckCircle2 } from 'lucide-react';
import {
  CATEGORY_LABELS,
  FOLLOWUP_LABELS,
  INTENT_SHORT_LABELS,
  type BusinessCard,
  type Exhibition,
  type FollowUpStatus,
} from '../types';

interface FollowUpQueueViewProps {
  cards: BusinessCard[];
  exhibitions: Exhibition[];
  onSelectCard: (card: BusinessCard) => void;
  onAdvanceStatus: (card: BusinessCard, nextStatus: FollowUpStatus) => Promise<void>;
}

const NEXT_STAGE: Partial<Record<FollowUpStatus, FollowUpStatus>> = {
  pending: 'sent_info',
  sent_info: 'sent_sample',
  sent_sample: 'quoting',
  quoting: 'closed',
};

export function FollowUpQueueView({
  cards,
  exhibitions,
  onSelectCard,
  onAdvanceStatus,
}: FollowUpQueueViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const inSevenDays = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);
  const expoMap = new Map(exhibitions.map((e) => [e.id, e]));

  const activeCards = cards.filter(
    (c) => c.followUpStatus !== 'closed' && c.followUpStatus !== 'archived'
  );

  const overdue = activeCards
    .filter((c) => c.nextFollowUpDate && c.nextFollowUpDate < today)
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const dueToday = activeCards.filter((c) => c.nextFollowUpDate === today);

  const upcoming = activeCards
    .filter(
      (c) => c.nextFollowUpDate && c.nextFollowUpDate > today && c.nextFollowUpDate <= inSevenDays
    )
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const laterOrUnscheduled = activeCards
    .filter((c) => !c.nextFollowUpDate || c.nextFollowUpDate > inSevenDays)
    .sort((a, b) => a.intentLevel.localeCompare(b.intentLevel));

  const sections = [
    {
      key: 'overdue',
      title: '已逾期需立即回访',
      accentClass: 'text-red-700',
      items: overdue,
    },
    {
      key: 'today',
      title: '今日待跟进客户',
      accentClass: 'text-amber-700',
      items: dueToday,
    },
    {
      key: 'upcoming',
      title: '未来 7 天计划跟进',
      accentClass: 'text-slate-900',
      items: upcoming,
    },
    {
      key: 'later',
      title: '后续跟进 / 未设日期',
      accentClass: 'text-slate-700',
      items: laterOrUnscheduled,
    },
  ];

  if (activeCards.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-900 mb-1">当前没有待跟进的活跃客户</p>
        <p className="text-xs text-slate-500">
          所有客户均已成交或归档，或者尚未录入新名片。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">展后跟进日程与待办队列</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          按截止日期自动排序，支持一键推进客户跟进阶段，防止展后黄金 72 小时商机流失
        </p>
      </div>

      {sections.map((section) => {
        if (section.items.length === 0) return null;
        return (
          <section key={section.key} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className={`text-sm font-semibold ${section.accentClass}`}>
                {section.title}
                <span className="ml-2 font-mono tabular-nums text-xs text-slate-500 font-normal">
                  ({section.items.length})
                </span>
              </h3>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {section.items.map((card) => {
                const nextStatus = NEXT_STAGE[card.followUpStatus];
                const expoName = expoMap.get(card.exhibitionId)?.name || '未分组展会';
                return (
                  <div
                    key={card.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={() => onSelectCard(card)}
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-1 flex-wrap">
                        <span
                          className={
                            card.intentLevel === 'A'
                              ? 'font-semibold text-green-700'
                              : card.intentLevel === 'B'
                                ? 'font-semibold text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {INTENT_SHORT_LABELS[card.intentLevel]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[card.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{expoName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">
                          {FOLLOWUP_LABELS[card.followUpStatus]}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {card.name}
                        <span className="font-normal text-slate-600 ml-2">{card.company}</span>
                      </p>
                      {card.conversationSummary && (
                        <p className="text-xs text-slate-500 line-clamp-1 mt-1">
                          {card.conversationSummary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600">
                        <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{card.nextFollowUpDate || '未设日期'}</span>
                      </div>

                      {nextStatus && (
                        <button
                          type="button"
                          onClick={() => onAdvanceStatus(card, nextStatus)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <span>推进至「{FOLLOWUP_LABELS[nextStatus]}」</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
