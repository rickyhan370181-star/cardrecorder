const DB_NAME = 'expofolio_media_store';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
const IDB_PREFIX = 'idb:';

const memoryCache = new Map<string, string>();

function openPhotoDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function compressImageToDataUrl(file: File, maxDimension = 1400, quality = 0.82): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取该图片文件，请更换 JPG / PNG / WebP 格式。'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('浏览器画布初始化失败');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function savePhotoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('仅支持上传图片格式文件（JPG、PNG、WebP）');
  }
  const dataUrl = await compressImageToDataUrl(file);
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `photo_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
      : `photo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const db = await openPhotoDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      id,
      dataUrl,
      name: file.name,
      createdAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const ref = `${IDB_PREFIX}${id}`;
  memoryCache.set(ref, dataUrl);
  return ref;
}

export async function resolvePhotoUrl(ref: string): Promise<string | null> {
  if (!ref) return null;
  if (!ref.startsWith(IDB_PREFIX)) {
    return ref;
  }
  const cached = memoryCache.get(ref);
  if (cached) return cached;

  const id = ref.slice(IDB_PREFIX.length);
  try {
    const db = await openPhotoDB();
    const record = await new Promise<{ dataUrl?: string } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as { dataUrl?: string } | undefined);
      req.onerror = () => reject(req.error);
    });
    if (record?.dataUrl) {
      memoryCache.set(ref, record.dataUrl);
      return record.dataUrl;
    }
    return null;
  } catch {
    return null;
  }
}

export async function deletePhotoRef(ref: string): Promise<void> {
  if (!ref || !ref.startsWith(IDB_PREFIX)) return;
  memoryCache.delete(ref);
  const id = ref.slice(IDB_PREFIX.length);
  try {
    const db = await openPhotoDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Best-effort cleanup
  }
}

export function isLocalDevicePhoto(ref: string): boolean {
  return ref.startsWith(IDB_PREFIX);
}
