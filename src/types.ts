import type { Timestamp } from 'firebase/firestore';

export type CustomerCategory =
  | 'buyer'
  | 'distributor'
  | 'supplier'
  | 'partner'
  | 'media'
  | 'other';

export type IntentLevel = 'A' | 'B' | 'C';

export type FollowUpStatus =
  | 'pending'
  | 'sent_info'
  | 'sent_sample'
  | 'quoting'
  | 'closed'
  | 'archived';

export type NoteScenario = 'booth' | 'dinner' | 'followup' | 'sample' | 'other';

export interface Exhibition {
  id: string;
  ownerId: string;
  name: string;
  location: string;
  startDate: string;
  endDate: string;
  boothNumber: string;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BusinessCard {
  id: string;
  ownerId: string;
  exhibitionId: string;
  name: string;
  company: string;
  title: string;
  phone: string;
  email: string;
  wechat: string;
  website: string;
  countryRegion: string;
  boothNumber: string;
  category: CustomerCategory;
  intentLevel: IntentLevel;
  followUpStatus: FollowUpStatus;
  nextFollowUpDate: string;
  conversationSummary: string;
  tags: string[];
  cardFrontPhotoRef: string;
  cardBackPhotoRef: string;
  groupPhotoRefs: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ConversationNote {
  id: string;
  ownerId: string;
  cardId: string;
  scenario: NoteScenario;
  content: string;
  highlights: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

// Verbatim validation bounds synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  exhibitionName: 120,
  location: 120,
  date: 20,
  boothNumber: 40,
  exhibitionNotes: 1000,
  cardName: 80,
  company: 120,
  title: 80,
  phone: 40,
  email: 120,
  wechat: 80,
  website: 200,
  countryRegion: 80,
  conversationSummary: 4000,
  tagsMaxCount: 10,
  tagMaxLength: 40,
  photoRefMaxLength: 250,
  groupPhotosMaxCount: 8,
  noteContent: 3000,
  highlightsMaxCount: 8,
  highlightMaxLength: 40,
} as const;

export const CATEGORY_LABELS: Record<CustomerCategory, string> = {
  buyer: '终端采购商',
  distributor: '经销商 / 代理',
  supplier: '上游供应商',
  partner: '渠道合作伙伴',
  media: '行业媒体 / 机构',
  other: '其他联系人',
};

export const INTENT_LABELS: Record<IntentLevel, string> = {
  A: 'A类 · 高意向',
  B: 'B类 · 潜在跟进',
  C: 'C类 · 一般咨询',
};

export const INTENT_SHORT_LABELS: Record<IntentLevel, string> = {
  A: 'A类高意向',
  B: 'B类潜在',
  C: 'C类一般',
};

export const FOLLOWUP_LABELS: Record<FollowUpStatus, string> = {
  pending: '待跟进',
  sent_info: '已发资料',
  sent_sample: '已寄样品',
  quoting: '报价谈判中',
  closed: '已成交',
  archived: '已归档锁定',
};

export const SCENARIO_LABELS: Record<NoteScenario, string> = {
  booth: '展位现场交谈',
  dinner: '晚宴 / 约见',
  followup: '展后电话 / 邮件跟进',
  sample: '寄样与测试反馈',
  other: '其他沟通',
};

export const QUICK_NOTE_HIGHLIGHTS = [
  '明确询价',
  '需寄样品',
  '年度采购计划',
  '关注交期',
  '贴牌定制需求',
  '竞品替换',
  '决策人本人',
  '需寄电子画册',
] as const;

export type WorkspaceView = 'cards' | 'followups' | 'gallery';
export type DisplayMode = 'grid' | 'table';
