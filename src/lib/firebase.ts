import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  FIELD_LIMITS,
  type BusinessCard,
  type CustomerCategory,
  type Exhibition,
  type FollowUpStatus,
  type IntentLevel,
  type NoteScenario,
} from '../types';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalAutoDetectLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return firebaseSignOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<'ok' | 'offline'> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'offline';
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return 'ok';
  } catch (error) {
    const code = (error as { code?: string })?.code ?? '';
    const message = error instanceof Error ? error.message : String(error);
    if (code === 'permission-denied' || message.includes('Missing or insufficient permissions')) {
      return 'ok';
    }
    if (code === 'unavailable' || message.includes('the client is offline')) {
      console.warn('Cloud Firestore is currently unreachable; offline cache or local mode remains available.');
      return 'offline';
    }
    return 'ok';
  }
}

function clip(value: string | undefined | null, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function sanitizeStringList(
  values: string[] | undefined,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(values)) return [];
  const deduped: string[] = [];
  for (const item of values) {
    const cleaned = clip(item, maxItemLen);
    if (cleaned && !deduped.includes(cleaned)) {
      deduped.push(cleaned);
    }
    if (deduped.length >= maxItems) break;
  }
  return deduped;
}

export function generateSafeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${raw}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export interface ExhibitionInput {
  name: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  boothNumber?: string;
  notes?: string;
}

export function buildExhibitionCreatePayload(ownerId: string, input: ExhibitionInput) {
  return {
    ownerId,
    name: clip(input.name, FIELD_LIMITS.exhibitionName),
    location: clip(input.location, FIELD_LIMITS.location),
    startDate: clip(input.startDate, FIELD_LIMITS.date),
    endDate: clip(input.endDate, FIELD_LIMITS.date),
    boothNumber: clip(input.boothNumber, FIELD_LIMITS.boothNumber),
    notes: clip(input.notes, FIELD_LIMITS.exhibitionNotes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildExhibitionUpdatePayload(input: ExhibitionInput) {
  return {
    name: clip(input.name, FIELD_LIMITS.exhibitionName),
    location: clip(input.location, FIELD_LIMITS.location),
    startDate: clip(input.startDate, FIELD_LIMITS.date),
    endDate: clip(input.endDate, FIELD_LIMITS.date),
    boothNumber: clip(input.boothNumber, FIELD_LIMITS.boothNumber),
    notes: clip(input.notes, FIELD_LIMITS.exhibitionNotes),
    updatedAt: serverTimestamp(),
  };
}

export interface BusinessCardInput {
  exhibitionId: string;
  name: string;
  company: string;
  title?: string;
  phone?: string;
  email?: string;
  wechat?: string;
  website?: string;
  countryRegion?: string;
  boothNumber?: string;
  category: CustomerCategory;
  intentLevel: IntentLevel;
  followUpStatus: FollowUpStatus;
  nextFollowUpDate?: string;
  conversationSummary?: string;
  tags?: string[];
  cardFrontPhotoRef?: string;
  cardBackPhotoRef?: string;
  groupPhotoRefs?: string[];
}

export function buildCardCreatePayload(ownerId: string, input: BusinessCardInput) {
  return {
    ownerId,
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
    tags: sanitizeStringList(input.tags, FIELD_LIMITS.tagsMaxCount, FIELD_LIMITS.tagMaxLength),
    cardFrontPhotoRef: clip(input.cardFrontPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    cardBackPhotoRef: clip(input.cardBackPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    groupPhotoRefs: sanitizeStringList(
      input.groupPhotoRefs,
      FIELD_LIMITS.groupPhotosMaxCount,
      FIELD_LIMITS.photoRefMaxLength
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildCardUpdatePayload(input: BusinessCardInput) {
  return {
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
    tags: sanitizeStringList(input.tags, FIELD_LIMITS.tagsMaxCount, FIELD_LIMITS.tagMaxLength),
    cardFrontPhotoRef: clip(input.cardFrontPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    cardBackPhotoRef: clip(input.cardBackPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    groupPhotoRefs: sanitizeStringList(
      input.groupPhotoRefs,
      FIELD_LIMITS.groupPhotosMaxCount,
      FIELD_LIMITS.photoRefMaxLength
    ),
    updatedAt: serverTimestamp(),
  };
}

export function buildFollowUpUpdatePayload(
  followUpStatus: FollowUpStatus,
  nextFollowUpDate: string
) {
  return {
    followUpStatus,
    nextFollowUpDate: clip(nextFollowUpDate, FIELD_LIMITS.date),
    updatedAt: serverTimestamp(),
  };
}

export function buildPhotosUpdatePayload(
  cardFrontPhotoRef: string,
  cardBackPhotoRef: string,
  groupPhotoRefs: string[]
) {
  return {
    cardFrontPhotoRef: clip(cardFrontPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    cardBackPhotoRef: clip(cardBackPhotoRef, FIELD_LIMITS.photoRefMaxLength),
    groupPhotoRefs: sanitizeStringList(
      groupPhotoRefs,
      FIELD_LIMITS.groupPhotosMaxCount,
      FIELD_LIMITS.photoRefMaxLength
    ),
    updatedAt: serverTimestamp(),
  };
}

export interface NoteInput {
  scenario: NoteScenario;
  content: string;
  highlights?: string[];
}

export function buildNoteCreatePayload(ownerId: string, cardId: string, input: NoteInput) {
  return {
    ownerId,
    cardId,
    scenario: input.scenario,
    content: clip(input.content, FIELD_LIMITS.noteContent),
    highlights: sanitizeStringList(
      input.highlights,
      FIELD_LIMITS.highlightsMaxCount,
      FIELD_LIMITS.highlightMaxLength
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildNoteUpdatePayload(input: NoteInput) {
  return {
    scenario: input.scenario,
    content: clip(input.content, FIELD_LIMITS.noteContent),
    highlights: sanitizeStringList(
      input.highlights,
      FIELD_LIMITS.highlightsMaxCount,
      FIELD_LIMITS.highlightMaxLength
    ),
    updatedAt: serverTimestamp(),
  };
}

export type { Exhibition, BusinessCard };
