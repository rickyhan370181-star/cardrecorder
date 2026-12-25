import * as XLSX from 'xlsx';
import {
  CATEGORY_LABELS,
  FOLLOWUP_LABELS,
  INTENT_LABELS,
  SCENARIO_LABELS,
  type BusinessCard,
  type ConversationNote,
  type Exhibition,
} from '../types';

export interface ExcelExportOptions {
  cards: BusinessCard[];
  exhibitions: Exhibition[];
  notesByCardId?: Record<string, ConversationNote[]>;
  includeSummarySheet: boolean;
  includeTimelineSheet: boolean;
  fileNamePrefix?: string;
}

function formatDateTime(ts: BusinessCard['createdAt']): string {
  if (!ts) return '';
  try {
    const date = ts.toDate();
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

export function exportCardsToExcel(options: ExcelExportOptions): string {
  const {
    cards,
    exhibitions,
    notesByCardId = {},
    includeSummarySheet,
    includeTimelineSheet,
    fileNamePrefix = '展会名片客户汇总',
  } = options;

  const expoMap = new Map(exhibitions.map((e) => [e.id, e]));
  const workbook = XLSX.utils.book_new();

  // Sheet 1: 客户名片与交谈明细
  const cardRows = cards.map((card, index) => {
    const expo = expoMap.get(card.exhibitionId);
    const notes = notesByCardId[card.id] || [];
    const cardScanCount = (card.cardFrontPhotoRef ? 1 : 0) + (card.cardBackPhotoRef ? 1 : 0);
    const combinedTimeline = notes
      .map((n) => `[${formatDateTime(n.createdAt) || '近期'} · ${SCENARIO_LABELS[n.scenario]}] ${n.content}`)
      .join('\n');

    return {
      序号: index + 1,
      所属展会: expo?.name || '未分组展会',
      展会地点: expo?.location || '',
      客户姓名: card.name,
      职位: card.title,
      公司名称: card.company,
      意向等级: INTENT_LABELS[card.intentLevel],
      客户分类: CATEGORY_LABELS[card.category],
      跟进状态: FOLLOWUP_LABELS[card.followUpStatus],
      下次跟进日期: card.nextFollowUpDate || '',
      联系电话: card.phone,
      电子邮箱: card.email,
      '微信 / 社交账号': card.wechat,
      国家或地区: card.countryRegion,
      展位号或碰面地点: card.boothNumber,
      自定义标签: card.tags.join('、'),
      核心交谈内容: card.conversationSummary,
      历史交谈明细: combinedTimeline,
      名片照片数: cardScanCount,
      客户合影数: card.groupPhotoRefs.length,
      公司官网: card.website,
      录入时间: formatDateTime(card.createdAt),
    };
  });

  const detailSheet = XLSX.utils.json_to_sheet(
    cardRows.length > 0
      ? cardRows
      : [
          {
            序号: '',
            所属展会: '',
            展会地点: '',
            客户姓名: '暂无数据',
          },
        ]
  );

  detailSheet['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 16 },
    { wch: 26 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 18 },
    { wch: 24 },
    { wch: 18 },
    { wch: 14 },
    { wch: 16 },
    { wch: 22 },
    { wch: 42 },
    { wch: 46 },
    { wch: 12 },
    { wch: 12 },
    { wch: 24 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(workbook, detailSheet, '客户名片与交谈明细');

  // Sheet 2: 展会与意向汇总统计
  if (includeSummarySheet) {
    const grouped = new Map<
      string,
      {
        expoName: string;
        location: string;
        dateRange: string;
        total: number;
        intentA: number;
        intentB: number;
        intentC: number;
        pending: number;
        closed: number;
        groupPhotos: number;
      }
    >();

    for (const card of cards) {
      const expo = expoMap.get(card.exhibitionId);
      const key = card.exhibitionId || 'ungrouped';
      const existing = grouped.get(key) || {
        expoName: expo?.name || '未分组展会',
        location: expo?.location || '',
        dateRange: expo?.startDate
          ? `${expo.startDate}${expo.endDate ? ` ~ ${expo.endDate}` : ''}`
          : '',
        total: 0,
        intentA: 0,
        intentB: 0,
        intentC: 0,
        pending: 0,
        closed: 0,
        groupPhotos: 0,
      };
      existing.total += 1;
      if (card.intentLevel === 'A') existing.intentA += 1;
      if (card.intentLevel === 'B') existing.intentB += 1;
      if (card.intentLevel === 'C') existing.intentC += 1;
      if (card.followUpStatus === 'pending') existing.pending += 1;
      if (card.followUpStatus === 'closed') existing.closed += 1;
      existing.groupPhotos += card.groupPhotoRefs.length;
      grouped.set(key, existing);
    }

    const summaryRows = Array.from(grouped.values()).map((row) => ({
      展会名称: row.expoName,
      举办地点: row.location,
      展会日期: row.dateRange,
      客户名片总数: row.total,
      A类高意向: row.intentA,
      B类潜在: row.intentB,
      C类一般: row.intentC,
      待跟进人数: row.pending,
      已成交人数: row.closed,
      客户合影总数: row.groupPhotos,
    }));

    const summarySheet = XLSX.utils.json_to_sheet(
      summaryRows.length > 0 ? summaryRows : [{ 展会名称: '暂无统计数据' }]
    );
    summarySheet['!cols'] = [
      { wch: 28 },
      { wch: 18 },
      { wch: 24 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(workbook, summarySheet, '展会汇总统计');
  }

  // Sheet 3: 详细交谈时间线
  if (includeTimelineSheet) {
    const timelineRows: Record<string, string | number>[] = [];
    for (const card of cards) {
      const expo = expoMap.get(card.exhibitionId);
      const notes = notesByCardId[card.id] || [];
      for (const note of notes) {
        timelineRows.push({
          所属展会: expo?.name || '未分组展会',
          客户姓名: card.name,
          公司名称: card.company,
          沟通场景: SCENARIO_LABELS[note.scenario],
          重点标签: note.highlights.join('、'),
          交谈详情: note.content,
          记录时间: formatDateTime(note.createdAt),
        });
      }
    }

    const timelineSheet = XLSX.utils.json_to_sheet(
      timelineRows.length > 0
        ? timelineRows
        : [{ 提示: '当前导出范围内暂无额外时间线记录，核心交谈内容已包含在明细表中。' }]
    );
    timelineSheet['!cols'] = [
      { wch: 24 },
      { wch: 14 },
      { wch: 24 },
      { wch: 18 },
      { wch: 24 },
      { wch: 52 },
      { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(workbook, timelineSheet, '交谈记录时间线');
  }

  const today = new Date();
  const stamp = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(
    today.getDate()
  ).padStart(2, '0')}`;
  const fileName = `${fileNamePrefix}_${stamp}.xlsx`;

  XLSX.writeFile(workbook, fileName);
  return fileName;
}

export function downloadVCard(card: BusinessCard, exhibitionName?: string) {
  const escapeVcf = (str: string) => str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVcf(card.name)}`,
    `N:${escapeVcf(card.name)};;;;`,
    card.company ? `ORG:${escapeVcf(card.company)}` : '',
    card.title ? `TITLE:${escapeVcf(card.title)}` : '',
    card.phone ? `TEL;TYPE=CELL,VOICE:${card.phone}` : '',
    card.email ? `EMAIL;TYPE=WORK,INTERNET:${card.email}` : '',
    card.website ? `URL:${card.website}` : '',
    `NOTE:${escapeVcf(
      [
        exhibitionName ? `展会: ${exhibitionName}` : '',
        `意向: ${INTENT_LABELS[card.intentLevel]}`,
        `分类: ${CATEGORY_LABELS[card.category]}`,
        card.wechat ? `微信/IM: ${card.wechat}` : '',
        card.conversationSummary ? `交谈要点: ${card.conversationSummary}` : '',
      ]
        .filter(Boolean)
        .join(' | ')
    )}`,
    'END:VCARD',
  ].filter(Boolean);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${card.name}_${card.company || '名片'}.vcf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
