import { Timestamp } from 'firebase/firestore';
import {
  FIELD_LIMITS,
  type BusinessCard,
  type ConversationNote,
  type Exhibition,
  type FollowUpStatus,
} from '../types';
import {
  generateSafeId,
  type BusinessCardInput,
  type ExhibitionInput,
  type NoteInput,
} from './firebase';

const STORAGE_KEYS = {
  mode: 'expofolio_storage_mode_v1',
  exhibitions: 'expofolio_local_exhibitions_v1',
  cards: 'expofolio_local_cards_v1',
  notes: 'expofolio_local_notes_v1',
} as const;

export const LOCAL_OWNER_ID = 'local_device_user';

interface SerializedExhibition extends Omit<Exhibition, 'createdAt' | 'updatedAt'> {
  createdAtMs: number;
  updatedAtMs: number;
}

interface SerializedCard extends Omit<BusinessCard, 'createdAt' | 'updatedAt'> {
  createdAtMs: number;
  updatedAtMs: number;
}

interface SerializedNote extends Omit<ConversationNote, 'createdAt' | 'updatedAt'> {
  createdAtMs: number;
  updatedAtMs: number;
}

function clip(value: string | undefined | null, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function sanitizeList(values: string[] | undefined, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(values)) return [];
  const res: string[] = [];
  for (const item of values) {
    const cleaned = clip(item, maxLen);
    if (cleaned && !res.includes(cleaned)) res.push(cleaned);
    if (res.length >= maxItems) break;
  }
  return res;
}

function toTimestamp(ms: number): Timestamp {
  return Timestamp.fromMillis(ms || Date.now());
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getSavedAppMode(): 'local' | 'cloud' | null {
  try {
    const v = localStorage.getItem(STORAGE_KEYS.mode);
    return v === 'local' || v === 'cloud' ? v : null;
  } catch {
    return null;
  }
}

export function setSavedAppMode(mode: 'local' | 'cloud' | null) {
  try {
    if (!mode) localStorage.removeItem(STORAGE_KEYS.mode);
    else localStorage.setItem(STORAGE_KEYS.mode, mode);
  } catch {
    // ignore storage errors
  }
}

// Exhibitions
export function loadLocalExhibitions(): Exhibition[] {
  const rows = readJson<SerializedExhibition[]>(STORAGE_KEYS.exhibitions, []);
  return rows
    .map((r) => ({
      ...r,
      createdAt: toTimestamp(r.createdAtMs),
      updatedAt: toTimestamp(r.updatedAtMs),
    }))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

export function createLocalExhibition(input: ExhibitionInput): Exhibition {
  const now = Date.now();
  const item: SerializedExhibition = {
    id: generateSafeId('expo'),
    ownerId: LOCAL_OWNER_ID,
    name: clip(input.name, FIELD_LIMITS.exhibitionName),
    location: clip(input.location, FIELD_LIMITS.location),
    startDate: clip(input.startDate, FIELD_LIMITS.date),
    endDate: clip(input.endDate, FIELD_LIMITS.date),
    boothNumber: clip(input.boothNumber, FIELD_LIMITS.boothNumber),
    notes: clip(input.notes, FIELD_LIMITS.exhibitionNotes),
    createdAtMs: now,
    updatedAtMs: now,
  };
  const existing = readJson<SerializedExhibition[]>(STORAGE_KEYS.exhibitions, []);
  writeJson(STORAGE_KEYS.exhibitions, [item, ...existing]);
  return {
    ...item,
    createdAt: toTimestamp(now),
    updatedAt: toTimestamp(now),
  };
}

export function updateLocalExhibition(id: string, input: ExhibitionInput): void {
  const existing = readJson<SerializedExhibition[]>(STORAGE_KEYS.exhibitions, []);
  const now = Date.now();
  const next = existing.map((item) =>
    item.id === id
      ? {
          ...item,
          name: clip(input.name, FIELD_LIMITS.exhibitionName),
          location: clip(input.location, FIELD_LIMITS.location),
          startDate: clip(input.startDate, FIELD_LIMITS.date),
          endDate: clip(input.endDate, FIELD_LIMITS.date),
          boothNumber: clip(input.boothNumber, FIELD_LIMITS.boothNumber),
          notes: clip(input.notes, FIELD_LIMITS.exhibitionNotes),
          updatedAtMs: now,
        }
      : item
  );
  writeJson(STORAGE_KEYS.exhibitions, next);
}

export function deleteLocalExhibition(id: string): void {
  const existing = readJson<SerializedExhibition[]>(STORAGE_KEYS.exhibitions, []);
  writeJson(
    STORAGE_KEYS.exhibitions,
    existing.filter((item) => item.id !== id)
  );
}

// Business Cards
export function loadLocalCards(): BusinessCard[] {
  const rows = readJson<SerializedCard[]>(STORAGE_KEYS.cards, []);
  return rows
    .map((r) => ({
      ...r,
      createdAt: toTimestamp(r.createdAtMs),
      updatedAt: toTimestamp(r.updatedAtMs),
    }))
    .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
}

export function createLocalCard(input: BusinessCardInput): BusinessCard {
  const now = Date.now();
  const item: SerializedCard = {
    id: generateSafeId('card'),
    ownerId: LOCAL_OWNER_ID,
    exhibitionId: clip(input.exhibitionId, 128),
    name: clip(input.name, FIELD_LIMITS.cardName),
    company: clip(input.company, FIELD_LIMITS.company),
    title: clip(input.title, FIELD_LIMITS.title),
    phone: clip(input.phone, FIELD_LIMITS.phone),
    email: clip(input.email, FIELD_LIMITS.email),
    wechat: clip(input.wechat, FIELD_LIMITS.wechat),
    website: clip(input.website, FIELD_LIMITS.website),
    countryRegion: clip(input.countryRegion, FIELD_LIMITS.countryRegion),
    boothNumber: clip(input.boothNumber, FIELD_LIMITS.boothNumber),
    category: input.category,
    intentLevel: input.intentLevel,
    followUpStatus: input.followUpStatus,
    nextFollowUpDate: clip(input.nextFollowUpDate, FIELD_LIMITS.date),
    conversationSummary: clip(input.conversationSummary, FIELD_LIMITS.conversationSummary),
    tags: sanitizeList(input.tags, FIELD_LIMITS.tagsMaxCount, FIELD_LIMITS.tagMaxLength),
    cardFrontPhotoRef: clip(input.cardFrontPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    cardBackPhotoRef: clip(input.cardBackPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    groupPhotoRefs: sanitizeList(
      input.groupPhotoRefs,
      FIELD_LIMITS.groupPhotosMaxCount,
      FIELD_LIMITS.photoRefMaxLength
    ),
    createdAtMs: now,
    updatedAtMs: now,
  };
  const existing = readJson<SerializedCard[]>(STORAGE_KEYS.cards, []);
  writeJson(STORAGE_KEYS.cards, [item, ...existing]);
  return {
    ...item,
    createdAt: toTimestamp(now),
    updatedAt: toTimestamp(now),
  };
}

export function updateLocalCard(id: string, input: BusinessCardInput): void {
  const existing = readJson<SerializedCard[]>(STORAGE_KEYS.cards, []);
  const now = Date.now();
  const next = existing.map((item) =>
    item.id === id && item.followUpStatus !== 'archived'
      ? {
          ...item,
          exhibitionId: clip(input.exhibitionId, 128),
          name: clip(input.name, FIELD_LIMITS.cardName),
          company: clip(input.company, FIELD_LIMITS.company),
          title: clip(input.title, FIELD_LIMITS.title),
          phone: clip(input.phone, FIELD_LIMITS.phone),
          email: clip(input.email, FIELD_LIMITS.email),
          wechat: clip(input.wechat, FIELD_LIMITS.wechat),
          website: clip(input.website, FIELD_LIMITS.website),
          countryRegion: clip(input.countryRegion, FIELD_LIMITS.countryRegion),
          boothNumber: clip(input.boothNumber, FIELD_LIMITS.boothNumber),
          category: input.category,
          intentLevel: input.intentLevel,
          followUpStatus: input.followUpStatus,
          nextFollowUpDate: clip(input.nextFollowUpDate, FIELD_LIMITS.date),
          conversationSummary: clip(input.conversationSummary, FIELD_LIMITS.conversationSummary),
          tags: sanitizeList(input.tags, FIELD_LIMITS.tagsMaxCount, FIELD_LIMITS.tagMaxLength),
          cardFrontPhotoRef: clip(input.cardFrontPhotoRef, FIELD_LIMITS.photoRefMaxLength),
          cardBackPhotoRef: clip(input.cardBackPhotoRef, FIELD_LIMITS.photoRefMaxLength),
          groupPhotoRefs: sanitizeList(
            input.groupPhotoRefs,
            FIELD_LIMITS.groupPhotosMaxCount,
            FIELD_LIMITS.photoRefMaxLength
          ),
          updatedAtMs: now,
        }
      : item
  );
  writeJson(STORAGE_KEYS.cards, next);
}

export function updateLocalCardFollowUp(
  id: string,
  followUpStatus: FollowUpStatus,
  nextFollowUpDate: string
): void {
  const existing = readJson<SerializedCard[]>(STORAGE_KEYS.cards, []);
  const now = Date.now();
  const next = existing.map((item) =>
    item.id === id && item.followUpStatus !== 'archived'
      ? {
          ...item,
          followUpStatus,
          nextFollowUpDate: clip(nextFollowUpDate, FIELD_LIMITS.date),
          updatedAtMs: now,
        }
      : item
  );
  writeJson(STORAGE_KEYS.cards, next);
}

export function updateLocalCardPhotos(
  id: string,
  cardFrontPhotoRef: string,
  cardBackPhotoRef: string,
  groupPhotoRefs: string[]
): void {
  const existing = readJson<SerializedCard[]>(STORAGE_KEYS.cards, []);
  const now = Date.now();
  const next = existing.map((item) =>
    item.id === id && item.followUpStatus !== 'archived'
      ? {
          ...item,
          cardFrontPhotoRef: clip(cardFrontPhotoRef, FIELD_LIMITS.photoRefMaxLength),
          cardBackPhotoRef: clip(cardBackPhotoRef, FIELD_LIMITS.photoRefMaxLength),
          groupPhotoRefs: sanitizeList(
            groupPhotoRefs,
            FIELD_LIMITS.groupPhotosMaxCount,
            FIELD_LIMITS.photoRefMaxLength
          ),
          updatedAtMs: now,
        }
      : item
  );
  writeJson(STORAGE_KEYS.cards, next);
}

export function deleteLocalCard(id: string): void {
  const existing = readJson<SerializedCard[]>(STORAGE_KEYS.cards, []);
  writeJson(
    STORAGE_KEYS.cards,
    existing.filter((item) => item.id !== id)
  );
  const allNotes = readJson<SerializedNote[]>(STORAGE_KEYS.notes, []);
  writeJson(
    STORAGE_KEYS.notes,
    allNotes.filter((n) => n.cardId !== id)
  );
}

// Conversation Notes
export function loadLocalNotesByCard(cardId: string): ConversationNote[] {
  const allNotes = readJson<SerializedNote[]>(STORAGE_KEYS.notes, []);
  return allNotes
    .filter((n) => n.cardId === cardId)
    .map((n) => ({
      ...n,
      createdAt: toTimestamp(n.createdAtMs),
      updatedAt: toTimestamp(n.updatedAtMs),
    }))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

export function createLocalNote(cardId: string, input: NoteInput): ConversationNote {
  const now = Date.now();
  const item: SerializedNote = {
    id: generateSafeId('note'),
    ownerId: LOCAL_OWNER_ID,
    cardId,
    scenario: input.scenario,
    content: clip(input.content, FIELD_LIMITS.noteContent),
    highlights: sanitizeList(
      input.highlights,
      FIELD_LIMITS.highlightsMaxCount,
      FIELD_LIMITS.highlightMaxLength
    ),
    createdAtMs: now,
    updatedAtMs: now,
  };
  const existing = readJson<SerializedNote[]>(STORAGE_KEYS.notes, []);
  writeJson(STORAGE_KEYS.notes, [item, ...existing]);
  return {
    ...item,
    createdAt: toTimestamp(now),
    updatedAt: toTimestamp(now),
  };
}

export function deleteLocalNote(noteId: string): void {
  const existing = readJson<SerializedNote[]>(STORAGE_KEYS.notes, []);
  writeJson(
    STORAGE_KEYS.notes,
    existing.filter((n) => n.id !== noteId)
  );
}
