import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Briefcase,
  CalendarClock,
  Camera,
  CheckSquare,
  Cloud,
  Database,
  Download,
  FileSpreadsheet,
  FolderKanban,
  FolderPlus,
  LayoutGrid,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Smartphone,
  Table2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FOLLOWUP_LABELS,
  INTENT_SHORT_LABELS,
  type BusinessCard,
  type CustomerCategory,
  type DisplayMode,
  type Exhibition,
  type FollowUpStatus,
  type IntentLevel,
  type WorkspaceView,
} from './types';
import {
  auth,
  buildCardCreatePayload,
  buildCardUpdatePayload,
  buildExhibitionCreatePayload,
  buildExhibitionUpdatePayload,
  buildFollowUpUpdatePayload,
  buildNoteCreatePayload,
  buildPhotosUpdatePayload,
  db,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
  type BusinessCardInput,
  type ExhibitionInput,
} from './lib/firebase';
import {
  createLocalCard,
  createLocalExhibition,
  createLocalNote,
  deleteLocalCard,
  deleteLocalExhibition,
  getSavedAppMode,
  loadLocalCards,
  loadLocalExhibitions,
  LOCAL_OWNER_ID,
  setSavedAppMode,
  updateLocalCard,
  updateLocalCardFollowUp,
  updateLocalCardPhotos,
  updateLocalExhibition,
} from './lib/localStore';
import { downloadVCard } from './lib/exportExcel';
import { SAMPLE_CARDS, SAMPLE_EXHIBITIONS } from './lib/sampleData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { PhotoFrame, PhotoLightbox } from './components/PhotoFrame';
import { ExhibitionModal } from './components/ExhibitionModal';
import { CardFormModal } from './components/CardFormModal';
import { CardDetailDrawer } from './components/CardDetailDrawer';
import { ExportExcelModal } from './components/ExportExcelModal';
import { PhotoGalleryView } from './components/PhotoGalleryView';
import { FollowUpQueueView } from './components/FollowUpQueueView';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';

function ExpoFolioApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageMode] = useState<'local' | 'cloud' | null>(() =>
    getSavedAppMode()
  );

  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [cards, setCards] = useState<BusinessCard[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Navigation & filters
  const [activeView, setActiveView] = useState<WorkspaceView>('cards');
  const [selectedExhibitionId, setSelectedExhibitionId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<CustomerCategory | 'all'>('all');
  const [intentFilter, setIntentFilter] = useState<IntentLevel | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FollowUpStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals & Drawers
  const [expoModalOpen, setExpoModalOpen] = useState(false);
  const [editingExpo, setEditingExpo] = useState<Exhibition | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<BusinessCard | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      const savedMode = getSavedAppMode();
      if (savedMode === 'local') {
        setStorageMode('local');
        return;
      }
      if (nextUser) {
        setStorageMode('cloud');
        setSavedAppMode('cloud');
      } else {
        setStorageMode(null);
        setExhibitions([]);
        setCards([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = storageMode === 'local' ? LOCAL_OWNER_ID : user?.uid;

  const refreshLocalState = () => {
    setExhibitions(loadLocalExhibitions());
    setCards(loadLocalCards());
  };

  useEffect(() => {
    if (storageMode === 'local') {
      setSyncError(null);
      setExhibitions(loadLocalExhibitions());
      setCards(loadLocalCards());
      setDataLoading(false);
      return;
    }

    if (!authReady || !user?.uid) return;
    const cloudUid = user.uid;
    setDataLoading(true);
    setSyncError(null);

    let cancelled = false;
    void testFirestoreConnection().then((status) => {
      if (!cancelled && status === 'offline') {
        setSyncError('当前网络暂无法连接云端数据库，您可先切换为「本地离线模式」继续使用。');
        setDataLoading(false);
      }
    });

    let expoLoaded = false;
    let cardsLoaded = false;
    const checkDone = () => {
      if (expoLoaded && cardsLoaded) setDataLoading(false);
    };

    const expoQuery = query(
      collection(db, 'exhibitions'),
      where('ownerId', '==', cloudUid),
      limit(100)
    );
    const unsubExpos = onSnapshot(
      expoQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Exhibition, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setExhibitions(list);
        expoLoaded = true;
        checkDone();
      },
      (error) => {
        setSyncError('无法读取展会数据');
        handleFirestoreError(error, OperationType.LIST, 'exhibitions');
      }
    );

    const cardsQuery = query(
      collection(db, 'cards'),
      where('ownerId', '==', cloudUid),
      limit(250)
    );
    const unsubCards = onSnapshot(
      cardsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BusinessCard, 'id'>) }))
          .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
        setCards(list);
        cardsLoaded = true;
        checkDone();
      },
      (error) => {
        setSyncError('无法读取客户名片数据');
        handleFirestoreError(error, OperationType.LIST, 'cards');
      }
    );

    return () => {
      cancelled = true;
      unsubExpos();
      unsubCards();
    };
  }, [authReady, user?.uid, storageMode]);

  const expoMap = useMemo(() => new Map(exhibitions.map((e) => [e.id, e])), [exhibitions]);

  const cardsByExpoCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of cards) {
      counts.set(card.exhibitionId, (counts.get(card.exhibitionId) || 0) + 1);
    }
    return counts;
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      if (selectedExhibitionId !== 'all' && card.exhibitionId !== selectedExhibitionId) {
        return false;
      }
      if (selectedCategory !== 'all' && card.category !== selectedCategory) {
        return false;
      }
      if (intentFilter !== 'all' && card.intentLevel !== intentFilter) {
        return false;
      }
      if (statusFilter !== 'all' && card.followUpStatus !== statusFilter) {
        return false;
      }
      if (q) {
        const expoName = expoMap.get(card.exhibitionId)?.name || '';
        const haystack = [
          card.name,
          card.company,
          card.title,
          card.phone,
          card.email,
          card.wechat,
          card.boothNumber,
          card.countryRegion,
          card.conversationSummary,
          expoName,
          ...card.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [cards, selectedExhibitionId, selectedCategory, intentFilter, statusFilter, searchQuery, expoMap]);

  const selectedCards = useMemo(
    () => cards.filter((c) => selectedIds.includes(c.id)),
    [cards, selectedIds]
  );

  const activeCard = useMemo(
    () => (activeCardId ? cards.find((c) => c.id === activeCardId) || null : null),
    [cards, activeCardId]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  const kpis = useMemo(() => {
    const scoped =
      selectedExhibitionId === 'all'
        ? cards
        : cards.filter((c) => c.exhibitionId === selectedExhibitionId);
    const highIntent = scoped.filter((c) => c.intentLevel === 'A').length;
    const dueSoon = scoped.filter(
      (c) =>
        c.followUpStatus !== 'closed' &&
        c.followUpStatus !== 'archived' &&
        (c.followUpStatus === 'pending' || (c.nextFollowUpDate && c.nextFollowUpDate <= todayStr))
    ).length;
    const totalPhotos = scoped.reduce((sum, c) => sum + c.groupPhotoRefs.length, 0);
    return {
      total: scoped.length,
      highIntent,
      dueSoon,
      totalPhotos,
    };
  }, [cards, selectedExhibitionId, todayStr]);

  const totalDueBadge = useMemo(
    () =>
      cards.filter(
        (c) =>
          c.followUpStatus !== 'closed' &&
          c.followUpStatus !== 'archived' &&
          c.nextFollowUpDate &&
          c.nextFollowUpDate <= todayStr
      ).length,
    [cards, todayStr]
  );

  // CRUD handlers
  const handleSaveExhibition = async (input: ExhibitionInput, existingId?: string) => {
    if (!uid) return;
    if (storageMode === 'local') {
      if (existingId) {
        updateLocalExhibition(existingId, input);
        showToast('展会分组已更新');
      } else {
        const created = createLocalExhibition(input);
        setSelectedExhibitionId(created.id);
        showToast(`已创建展会：${input.name}`);
      }
      refreshLocalState();
      return;
    }

    if (existingId) {
      const path = `exhibitions/${existingId}`;
      try {
        await updateDoc(doc(db, 'exhibitions', existingId), buildExhibitionUpdatePayload(input));
        showToast('展会分组已更新');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newId = generateSafeId('expo');
      const path = `exhibitions/${newId}`;
      try {
        await setDoc(doc(db, 'exhibitions', newId), buildExhibitionCreatePayload(uid, input));
        setSelectedExhibitionId(newId);
        showToast(`已创建展会：${input.name}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteExhibition = async (exhibitionId: string) => {
    if (storageMode === 'local') {
      deleteLocalExhibition(exhibitionId);
      if (selectedExhibitionId === exhibitionId) setSelectedExhibitionId('all');
      refreshLocalState();
      showToast('已删除展会分组');
      return;
    }
    const path = `exhibitions/${exhibitionId}`;
    try {
      await deleteDoc(doc(db, 'exhibitions', exhibitionId));
      if (selectedExhibitionId === exhibitionId) {
        setSelectedExhibitionId('all');
      }
      showToast('已删除展会分组');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveCard = async (input: BusinessCardInput, existingId?: string) => {
    if (!uid) return;
    if (storageMode === 'local') {
      if (existingId) {
        updateLocalCard(existingId, input);
        showToast(`已保存 ${input.name} 的名片修改`);
      } else {
        createLocalCard(input);
        showToast(`已录入客户名片：${input.name}`);
      }
      refreshLocalState();
      return;
    }
    if (existingId) {
      const path = `cards/${existingId}`;
      try {
        await updateDoc(doc(db, 'cards', existingId), buildCardUpdatePayload(input));
        showToast(`已保存 ${input.name} 的名片修改`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newId = generateSafeId('card');
      const path = `cards/${newId}`;
      try {
        await setDoc(doc(db, 'cards', newId), buildCardCreatePayload(uid, input));
        showToast(`已录入客户名片：${input.name}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleUpdateFollowUp = async (
    cardId: string,
    status: FollowUpStatus,
    nextDate: string
  ) => {
    if (storageMode === 'local') {
      updateLocalCardFollowUp(cardId, status, nextDate);
      refreshLocalState();
      showToast(`跟进状态已更新为「${FOLLOWUP_LABELS[status]}」`);
      return;
    }
    const path = `cards/${cardId}`;
    try {
      await updateDoc(doc(db, 'cards', cardId), buildFollowUpUpdatePayload(status, nextDate));
      showToast(`跟进状态已更新为「${FOLLOWUP_LABELS[status]}」`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleUpdatePhotos = async (
    cardId: string,
    frontRef: string,
    backRef: string,
    groupRefs: string[]
  ) => {
    if (storageMode === 'local') {
      updateLocalCardPhotos(cardId, frontRef, backRef, groupRefs);
      refreshLocalState();
      showToast('客户影像已更新');
      return;
    }
    const path = `cards/${cardId}`;
    try {
      await updateDoc(
        doc(db, 'cards', cardId),
        buildPhotosUpdatePayload(frontRef, backRef, groupRefs)
      );
      showToast('客户影像已更新');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (storageMode === 'local') {
      deleteLocalCard(cardId);
      setSelectedIds((prev) => prev.filter((id) => id !== cardId));
      refreshLocalState();
      showToast('已删除客户名片');
      return;
    }
    const path = `cards/${cardId}`;
    try {
      await deleteDoc(doc(db, 'cards', cardId));
      setSelectedIds((prev) => prev.filter((id) => id !== cardId));
      showToast('已删除客户名片');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    const targets = [...selectedIds];
    if (storageMode === 'local') {
      for (const id of targets) {
        deleteLocalCard(id);
      }
      setSelectedIds([]);
      refreshLocalState();
      showToast(`已删除 ${targets.length} 张名片`);
      return;
    }
    for (const id of targets) {
      const path = `cards/${id}`;
      try {
        await deleteDoc(doc(db, 'cards', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
    setSelectedIds([]);
    showToast(`已删除 ${targets.length} 张名片`);
  };

  const handleSeedDemoData = async () => {
    if (!uid || seedingDemo) return;
    setSeedingDemo(true);
    try {
      if (storageMode === 'local') {
        const keyToExpoId = new Map<string, string>();
        for (const sampleExpo of SAMPLE_EXHIBITIONS) {
          const createdExpo = createLocalExhibition(sampleExpo.data);
          keyToExpoId.set(sampleExpo.key, createdExpo.id);
        }
        for (const sampleCard of SAMPLE_CARDS) {
          const exhibitionId = keyToExpoId.get(sampleCard.exhibitionKey);
          if (!exhibitionId) continue;
          const createdCard = createLocalCard({ ...sampleCard.data, exhibitionId });
          for (const note of sampleCard.notes) {
            createLocalNote(createdCard.id, note);
          }
        }
        refreshLocalState();
        showToast('已导入 2 场示例展会与 5 位客户名片数据');
        return;
      }

      const keyToExpoId = new Map<string, string>();
      // Step 1: Create exhibitions first so relational exists() check passes for cards
      for (const sampleExpo of SAMPLE_EXHIBITIONS) {
        const expoId = generateSafeId('expo');
        const path = `exhibitions/${expoId}`;
        try {
          await setDoc(
            doc(db, 'exhibitions', expoId),
            buildExhibitionCreatePayload(uid, sampleExpo.data)
          );
          keyToExpoId.set(sampleExpo.key, expoId);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      // Step 2: Create cards and their timeline notes
      for (const sampleCard of SAMPLE_CARDS) {
        const exhibitionId = keyToExpoId.get(sampleCard.exhibitionKey);
        if (!exhibitionId) continue;
        const cardId = generateSafeId('card');
        const cardPath = `cards/${cardId}`;
        try {
          await setDoc(
            doc(db, 'cards', cardId),
            buildCardCreatePayload(uid, { ...sampleCard.data, exhibitionId })
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, cardPath);
        }

        for (const note of sampleCard.notes) {
          const noteId = generateSafeId('note');
          const notePath = `cards/${cardId}/notes/${noteId}`;
          try {
            await setDoc(
              doc(db, 'cards', cardId, 'notes', noteId),
              buildNoteCreatePayload(uid, cardId, note)
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, notePath);
          }
        }
      }
      showToast('已导入 2 场示例展会与 5 位客户名片数据');
    } finally {
      setSeedingDemo(false);
    }
  };

  const toggleSelectCard = (cardId: string) => {
    setSelectedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredCards.map((c) => c.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...filteredIds])));
    }
  };

  const openNewCardModal = () => {
    if (exhibitions.length === 0) {
      setEditingExpo(null);
      setExpoModalOpen(true);
      showToast('请先创建一个展会分组，再录入名片');
      return;
    }
    setEditingCard(null);
    setCardModalOpen(true);
  };

  const handleEnterLocalMode = () => {
    setSavedAppMode('local');
    setStorageMode('local');
  };

  const handleSwitchToCloud = async () => {
    try {
      await signInWithGoogle();
      setSavedAppMode('cloud');
      setStorageMode('cloud');
    } catch {
      showToast('未能连接谷歌账号登录，您可以继续使用本地离线模式');
    }
  };

  const handleSignOutOrLeave = async () => {
    if (storageMode === 'local') {
      setSavedAppMode(null);
      setStorageMode(null);
      return;
    }
    setSavedAppMode(null);
    await signOutUser();
  };

  if (!authReady && storageMode !== 'local') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">正在加载展脉名片夹工作台...</div>
      </div>
    );
  }

  if (storageMode !== 'local' && !user) {
    return (
      <>
        <LoginScreen onUseLocalMode={handleEnterLocalMode} />
        <OfflineBanner />
      </>
    );
  }

  const effectiveMode: 'local' | 'cloud' = storageMode === 'local' ? 'local' : 'cloud';
  const effectiveOwnerId = uid || LOCAL_OWNER_ID;

  const activeExhibition =
    selectedExhibitionId !== 'all' ? expoMap.get(selectedExhibitionId) : undefined;

  const breadcrumbCurrent =
    activeView === 'followups'
      ? '待跟进提醒队列'
      : activeView === 'gallery'
        ? '客户合影与名片相册'
        : activeExhibition
          ? activeExhibition.name
          : '全部展会名片';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-7 h-7 rounded-lg bg-blue-700 text-white flex items-center justify-center">
            <Briefcase className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900">展脉名片夹</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="关闭侧边栏"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Sidebar Nav Scroll */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Primary Views */}
        <nav className="space-y-1" aria-label="主视图导航">
          <button
            type="button"
            onClick={() => {
              setActiveView('cards');
              setSelectedExhibitionId('all');
              setSelectedCategory('all');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
              activeView === 'cards' && selectedExhibitionId === 'all' && selectedCategory === 'all'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4 shrink-0" />
              全部客户名片
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">{cards.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveView('followups');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
              activeView === 'followups'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <CalendarClock className="w-4 h-4 shrink-0" />
              待跟进提醒
            </span>
            {totalDueBadge > 0 && (
              <span className="font-mono tabular-nums text-xs font-semibold text-amber-700">
                {totalDueBadge}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveView('gallery');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
              activeView === 'gallery'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Camera className="w-4 h-4 shrink-0" />
              客户合影相册
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {cards.reduce((sum, c) => sum + c.groupPhotoRefs.length, 0)}
            </span>
          </button>
        </nav>

        {/* Exhibition Folders */}
        <div className="space-y-1.5">
          <div className="px-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">展会分类夹</span>
            <button
              type="button"
              onClick={() => {
                setEditingExpo(null);
                setExpoModalOpen(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              新建
            </button>
          </div>

          {exhibitions.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">
              暂无展会，点击右上角「新建」添加参展场次。
            </p>
          ) : (
            <div className="space-y-0.5">
              {exhibitions.map((expo) => {
                const isSelected = activeView === 'cards' && selectedExhibitionId === expo.id;
                const count = cardsByExpoCount.get(expo.id) || 0;
                return (
                  <div
                    key={expo.id}
                    className={`group flex items-center justify-between rounded-lg transition-colors ${
                      isSelected ? 'bg-blue-50 text-blue-800' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('cards');
                        setSelectedExhibitionId(expo.id);
                        setMobileMenuOpen(false);
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 text-left text-sm"
                    >
                      <FolderKanban className="w-4 h-4 shrink-0 opacity-70" />
                      <span className={`truncate ${isSelected ? 'font-semibold' : 'font-medium'}`}>
                        {expo.name}
                      </span>
                    </button>
                    <div className="flex items-center gap-1 pr-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpo(expo);
                          setExpoModalOpen(true);
                        }}
                        className="p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-slate-900 rounded transition-opacity"
                        aria-label={`编辑展会 ${expo.name}`}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <span className="font-mono tabular-nums text-xs text-slate-500 min-w-[18px] text-right">
                        {count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Customer Category Quick Filter */}
        <div className="space-y-1">
          <div className="px-3 text-xs font-semibold text-slate-500 mb-1.5">按客户角色筛选</div>
          {(Object.keys(CATEGORY_LABELS) as CustomerCategory[]).map((cat) => {
            const count = cards.filter((c) => c.category === cat).length;
            const active = activeView === 'cards' && selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveView('cards');
                  setSelectedCategory(active ? 'all' : cat);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{CATEGORY_LABELS[cat]}</span>
                <span
                  className={`font-mono tabular-nums ${
                    active ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar Account & Install Footer */}
      <div className="p-4 border-t border-slate-200 space-y-2.5 shrink-0">
        {cards.length === 0 && !dataLoading && (
          <button
            type="button"
            disabled={seedingDemo}
            onClick={handleSeedDemoData}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            {seedingDemo ? '正在导入示例...' : '导入示例展会数据'}
          </button>
        )}

        <PWAInstallButton />

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
              {effectiveMode === 'local' ? (
                <>
                  <Smartphone className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span>本地免登录模式</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span>{user?.displayName || '云端同步账号'}</span>
                </>
              )}
            </p>
            <p className="text-[11px] text-slate-500 truncate font-mono">
              {effectiveMode === 'local' ? '数据保存在本机 · 离线可用' : user?.email}
            </p>
          </div>
          {effectiveMode === 'local' ? (
            <button
              type="button"
              onClick={handleSwitchToCloud}
              title="登录谷歌账号启用云端同步"
              className="px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              云同步
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignOutOrLeave}
              title="退出登录"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
              aria-label="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-950/45 flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-[272px] h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left + 2 primary action buttons on right */}
        <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-white border-b border-slate-200">
          <div className="min-h-16 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2.5 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 active:bg-slate-200"
                aria-label="打开导航菜单"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-slate-400 whitespace-nowrap">展脉名片夹</span>
                <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                  /
                </span>
                <h1 className="font-semibold text-slate-900 truncate">{breadcrumbCurrent}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 active:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 text-slate-600" />
                <span>导出 Excel</span>
              </button>
              <button
                type="button"
                onClick={openNewCardModal}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 active:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>录入名片</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 space-y-6">
          {syncError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-3 rounded-lg flex flex-wrap items-center justify-between gap-3">
              <span>{syncError}</span>
              {storageMode === 'cloud' && (
                <button
                  type="button"
                  onClick={handleEnterLocalMode}
                  className="px-3 py-1.5 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 transition-colors whitespace-nowrap"
                >
                  切换为本地离线模式
                </button>
              )}
            </div>
          )}

          {/* Active Exhibition Contextual Meta Bar */}
          {activeView === 'cards' && activeExhibition && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {activeExhibition.location && <span>{activeExhibition.location}</span>}
                  {activeExhibition.location && activeExhibition.startDate && (
                    <span aria-hidden="true">·</span>
                  )}
                  {activeExhibition.startDate && (
                    <span className="font-mono tabular-nums">
                      {activeExhibition.startDate}
                      {activeExhibition.endDate ? ` ~ ${activeExhibition.endDate}` : ''}
                    </span>
                  )}
                  {activeExhibition.boothNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">我方展位：{activeExhibition.boothNumber}</span>
                    </>
                  )}
                </div>
                {activeExhibition.notes && (
                  <p className="text-xs text-slate-600 max-w-3xl">{activeExhibition.notes}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingExpo(activeExhibition);
                  setExpoModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                编辑展会信息
              </button>
            </div>
          )}

          {/* Compact Flat 4-Column KPI Strip */}
          {activeView === 'cards' && (
            <section
              aria-label="展会名片统计指标"
              className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200"
            >
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500 mb-1">当前范围名片总数</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {kpis.total}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500 mb-1">A类高意向客户</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-green-700">
                  {kpis.highIntent}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500 mb-1">待跟进 / 已到期</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-amber-700">
                  {kpis.dueSoon}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500 mb-1">已存客户合影数</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {kpis.totalPhotos}
                </p>
              </div>
            </section>
          )}

          {/* View Switching */}
          {activeView === 'gallery' ? (
            <PhotoGalleryView
              cards={cards}
              exhibitions={exhibitions}
              onSelectCard={(c) => setActiveCardId(c.id)}
              onPreviewPhoto={(url, caption) => setLightbox({ url, caption })}
            />
          ) : activeView === 'followups' ? (
            <FollowUpQueueView
              cards={cards}
              exhibitions={exhibitions}
              onSelectCard={(c) => setActiveCardId(c.id)}
              onAdvanceStatus={(card, nextStatus) =>
                handleUpdateFollowUp(card.id, nextStatus, card.nextFollowUpDate)
              }
            />
          ) : (
            <>
              {/* Filter & Search Toolbar */}
              <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  {/* Search Input */}
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="搜索姓名、公司、电话、交谈内容或标签..."
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  {/* Interactive Intent Segmented Filter */}
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    {(
                      [
                        { id: 'all', label: '全部意向' },
                        { id: 'A', label: 'A类高意向' },
                        { id: 'B', label: 'B类潜在' },
                        { id: 'C', label: 'C类一般' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setIntentFilter(opt.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          intentFilter === opt.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Follow-up Status Dropdown */}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as FollowUpStatus | 'all')}
                    aria-label="按跟进状态筛选"
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
                  >
                    <option value="all">全部跟进状态</option>
                    {(Object.keys(FOLLOWUP_LABELS) as FollowUpStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {FOLLOWUP_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Right Controls: Display Mode & Reset Filters */}
                <div className="flex items-center gap-2 shrink-0">
                  {(selectedCategory !== 'all' ||
                    intentFilter !== 'all' ||
                    statusFilter !== 'all' ||
                    searchQuery.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setIntentFilter('all');
                        setStatusFilter('all');
                        setSearchQuery('');
                      }}
                      className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 whitespace-nowrap"
                    >
                      清空筛选
                    </button>
                  )}

                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setDisplayMode('grid')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        displayMode === 'grid'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      卡片
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisplayMode('table')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        displayMode === 'table'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      表格
                    </button>
                  </div>
                </div>
              </section>

              {/* Batch Selection Action Strip */}
              {selectedIds.length > 0 && (
                <div className="bg-slate-900 text-white rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-blue-400" />
                    <span>
                      已勾选 <strong className="font-mono tabular-nums">{selectedIds.length}</strong>{' '}
                      位客户
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setExportModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-md font-medium whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      导出所选至 Excel
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchDelete}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-red-600 text-white rounded-md font-medium whitespace-nowrap transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      批量删除
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="px-2 py-1 text-slate-300 hover:text-white whitespace-nowrap"
                    >
                      取消选择
                    </button>
                  </div>
                </div>
              )}

              {/* Data Viewport: Loading / Empty / Grid / Table */}
              {dataLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-60 bg-white border border-slate-200 rounded-xl p-5 animate-pulse space-y-3"
                    >
                      <div className="h-3 w-1/2 bg-slate-200 rounded" />
                      <div className="h-5 w-2/3 bg-slate-200 rounded" />
                      <div className="h-24 w-full bg-slate-100 rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : filteredCards.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-slate-900">
                      {cards.length === 0 ? '开始建立您的第一个展会名片夹' : '没有符合当前筛选条件的客户'}
                    </h2>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      {cards.length === 0
                        ? '创建展会场次后即可拍照录入客户名片、记录交谈要点、上传客户合影，并随时一键导出 Excel 表格。'
                        : '请尝试清空搜索关键词，或切换展会分组与意向等级筛选条件。'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    {cards.length === 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={openNewCardModal}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          新建展会并录入名片
                        </button>
                        <button
                          type="button"
                          disabled={seedingDemo}
                          onClick={handleSeedDemoData}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                        >
                          <Database className="w-4 h-4 text-blue-700" />
                          {seedingDemo ? '正在导入示例...' : '导入示例展会数据体验'}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExhibitionId('all');
                          setSelectedCategory('all');
                          setIntentFilter('all');
                          setStatusFilter('all');
                          setSearchQuery('');
                        }}
                        className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        显示全部名片
                      </button>
                    )}
                  </div>
                </div>
              ) : displayMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {filteredCards.map((card) => {
                    const expoName = expoMap.get(card.exhibitionId)?.name || '未分组展会';
                    const isChecked = selectedIds.includes(card.id);
                    const coverRef = card.groupPhotoRefs[0] || card.cardFrontPhotoRef;
                    const isOverdue =
                      card.nextFollowUpDate &&
                      card.nextFollowUpDate < todayStr &&
                      card.followUpStatus !== 'closed' &&
                      card.followUpStatus !== 'archived';

                    return (
                      <article
                        key={card.id}
                        className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                          isChecked ? 'border-blue-600 ring-1 ring-blue-600/20' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Top unboxed metadata row + selection checkbox */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0 truncate">
                              <span
                                className={`font-semibold shrink-0 ${
                                  card.intentLevel === 'A'
                                    ? 'text-green-700'
                                    : card.intentLevel === 'B'
                                      ? 'text-amber-700'
                                      : 'text-slate-600'
                                }`}
                              >
                                {INTENT_SHORT_LABELS[card.intentLevel]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0">{CATEGORY_LABELS[card.category]}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{expoName}</span>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelectCard(card.id)}
                              aria-label={`选择 ${card.name}`}
                              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0 cursor-pointer"
                            />
                          </div>

                          {/* Primary Identity */}
                          <div
                            className="cursor-pointer group"
                            onClick={() => setActiveCardId(card.id)}
                          >
                            <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                              {card.name}
                              {card.title && (
                                <span className="text-xs font-normal text-slate-500 ml-2">
                                  {card.title}
                                </span>
                              )}
                            </h3>
                            <p className="text-sm text-slate-700 truncate mt-0.5">{card.company}</p>
                            {(card.phone || card.email) && (
                              <p className="text-xs font-mono tabular-nums text-slate-500 truncate mt-1">
                                {[card.phone, card.email].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>

                          {/* Optional Visual Thumbnail (Group Photo or Card Scan) */}
                          {coverRef && (
                            <PhotoFrame
                              photoRef={coverRef}
                              alt={`${card.name} 照片预览`}
                              className="w-full h-36"
                              onClick={() => setActiveCardId(card.id)}
                            />
                          )}

                          {/* Conversation Summary Snippet */}
                          {card.conversationSummary && (
                            <p
                              onClick={() => setActiveCardId(card.id)}
                              className="text-xs text-slate-600 leading-relaxed line-clamp-3 cursor-pointer"
                            >
                              {card.conversationSummary}
                            </p>
                          )}

                          {/* Unboxed Inline Tags */}
                          {card.tags.length > 0 && (
                            <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-slate-500">
                              {card.tags.slice(0, 4).map((t) => (
                                <span key={t}>#{t}</span>
                              ))}
                              {card.tags.length > 4 && (
                                <span className="font-mono">+{card.tags.length - 4}</span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Footer Status & Actions */}
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            <span
                              className={`font-medium ${
                                card.followUpStatus === 'closed'
                                  ? 'text-green-700'
                                  : isOverdue
                                    ? 'text-red-600'
                                    : 'text-slate-700'
                              }`}
                            >
                              {FOLLOWUP_LABELS[card.followUpStatus]}
                            </span>
                            {card.nextFollowUpDate && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span
                                  className={`font-mono tabular-nums ${
                                    isOverdue ? 'text-red-600 font-medium' : 'text-slate-500'
                                  }`}
                                >
                                  {isOverdue ? `逾期 ${card.nextFollowUpDate}` : card.nextFollowUpDate}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {card.groupPhotoRefs.length > 0 && (
                              <span
                                className="inline-flex items-center gap-1 text-slate-500 font-mono tabular-nums"
                                title="已存合影数量"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                {card.groupPhotoRefs.length}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadVCard(card, expoName)}
                              title="保存到手机通讯录"
                              className="p-1 text-slate-400 hover:text-slate-800 transition-colors"
                              aria-label={`导出 ${card.name} 通讯录`}
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveCardId(card.id)}
                              className="font-medium text-blue-700 hover:underline whitespace-nowrap"
                            >
                              详情与记录
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                /* High-Density Table View */
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                          <th className="py-3 pl-4 pr-2 w-10">
                            <input
                              type="checkbox"
                              checked={
                                filteredCards.length > 0 &&
                                filteredCards.every((c) => selectedIds.includes(c.id))
                              }
                              onChange={toggleSelectAllFiltered}
                              aria-label="全选当前列表"
                              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-3 whitespace-nowrap">客户与职位</th>
                          <th className="py-3 px-3 whitespace-nowrap">公司与地区</th>
                          <th className="py-3 px-3 whitespace-nowrap">所属展会</th>
                          <th className="py-3 px-3 whitespace-nowrap">意向 / 分类</th>
                          <th className="py-3 px-3 whitespace-nowrap">联系电话</th>
                          <th className="py-3 px-3 whitespace-nowrap">交谈内容摘要</th>
                          <th className="py-3 px-3 whitespace-nowrap text-right">合影</th>
                          <th className="py-3 px-3 whitespace-nowrap">跟进状态与日期</th>
                          <th className="py-3 pl-3 pr-4 whitespace-nowrap text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-sm">
                        {filteredCards.map((card) => {
                          const expoName = expoMap.get(card.exhibitionId)?.name || '未分组';
                          const isChecked = selectedIds.includes(card.id);
                          const isOverdue =
                            card.nextFollowUpDate &&
                            card.nextFollowUpDate < todayStr &&
                            card.followUpStatus !== 'closed' &&
                            card.followUpStatus !== 'archived';

                          return (
                            <tr
                              key={card.id}
                              className={`hover:bg-slate-50/80 transition-colors ${
                                isChecked ? 'bg-blue-50/30' : ''
                              }`}
                            >
                              <td className="py-2.5 pl-4 pr-2">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSelectCard(card.id)}
                                  aria-label={`选择 ${card.name}`}
                                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                                />
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setActiveCardId(card.id)}
                                  className="text-left group"
                                >
                                  <div className="font-semibold text-slate-900 group-hover:text-blue-700">
                                    {card.name}
                                  </div>
                                  {card.title && (
                                    <div className="text-xs text-slate-500">{card.title}</div>
                                  )}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 max-w-[200px]">
                                <div className="text-slate-800 truncate">{card.company}</div>
                                {card.countryRegion && (
                                  <div className="text-xs text-slate-500 truncate">
                                    {card.countryRegion}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 max-w-[160px] text-xs text-slate-600 truncate">
                                {expoName}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                                <span
                                  className={`font-semibold ${
                                    card.intentLevel === 'A'
                                      ? 'text-green-700'
                                      : card.intentLevel === 'B'
                                        ? 'text-amber-700'
                                        : 'text-slate-600'
                                  }`}
                                >
                                  {INTENT_SHORT_LABELS[card.intentLevel]}
                                </span>
                                <span className="text-slate-300 mx-1">/</span>
                                <span className="text-slate-600">
                                  {CATEGORY_LABELS[card.category]}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums text-xs text-slate-700">
                                {card.phone || '—'}
                              </td>
                              <td className="py-2.5 px-3 max-w-[240px]">
                                <p className="text-xs text-slate-600 truncate">
                                  {card.conversationSummary || '—'}
                                </p>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono tabular-nums text-xs text-slate-600">
                                {card.groupPhotoRefs.length}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                                <div
                                  className={`font-medium ${
                                    card.followUpStatus === 'closed'
                                      ? 'text-green-700'
                                      : isOverdue
                                        ? 'text-red-600'
                                        : 'text-slate-700'
                                  }`}
                                >
                                  {FOLLOWUP_LABELS[card.followUpStatus]}
                                </div>
                                {card.nextFollowUpDate && (
                                  <div className="font-mono tabular-nums text-slate-500">
                                    {card.nextFollowUpDate}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 pl-3 pr-4 whitespace-nowrap text-right">
                                <button
                                  type="button"
                                  onClick={() => setActiveCardId(card.id)}
                                  className="text-xs font-medium text-blue-700 hover:underline"
                                >
                                  查看
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <ExhibitionModal
        open={expoModalOpen}
        editing={editingExpo}
        cardCountInExhibition={editingExpo ? cardsByExpoCount.get(editingExpo.id) || 0 : 0}
        onClose={() => setExpoModalOpen(false)}
        onSave={handleSaveExhibition}
        onDelete={handleDeleteExhibition}
      />

      <CardFormModal
        open={cardModalOpen}
        editing={editingCard}
        exhibitions={exhibitions}
        defaultExhibitionId={selectedExhibitionId === 'all' ? '' : selectedExhibitionId}
        onClose={() => setCardModalOpen(false)}
        onSave={handleSaveCard}
        onRequestNewExhibition={() => {
          setEditingExpo(null);
          setExpoModalOpen(true);
        }}
      />

      <CardDetailDrawer
        card={activeCard}
        exhibition={activeCard ? expoMap.get(activeCard.exhibitionId) : undefined}
        ownerId={effectiveOwnerId}
        storageMode={effectiveMode}
        onClose={() => setActiveCardId(null)}
        onEdit={(card) => {
          setEditingCard(card);
          setCardModalOpen(true);
        }}
        onDelete={handleDeleteCard}
        onUpdateFollowUp={handleUpdateFollowUp}
        onUpdatePhotos={handleUpdatePhotos}
        onPreviewPhoto={(url, caption) => setLightbox({ url, caption })}
      />

      <ExportExcelModal
        open={exportModalOpen}
        ownerId={effectiveOwnerId}
        storageMode={effectiveMode}
        allCards={cards}
        filteredCards={filteredCards}
        selectedCards={selectedCards}
        exhibitions={exhibitions}
        activeExhibitionName={activeExhibition?.name}
        onClose={() => setExportModalOpen(false)}
      />

      <PhotoLightbox
        src={lightbox?.url || null}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />

      <OfflineBanner />

      {/* Quiet Bottom Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg border border-slate-800 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ExpoFolioApp />
    </ErrorBoundary>
  );
}
