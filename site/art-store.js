/* art-store.js — общее хранилище иллюстраций в IndexedDB (kaban_art_db),
   сжатие в WebP/JPEG на клиенте, общий пин-код (kaban_oracle_pin),
   шаринг/скачивание и вызов POST api/draw. */

(function (globalScope) {
  const DB_NAME = 'kaban_art_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'images';
  const ORACLE_PIN_KEY = 'kaban_oracle_pin';
  const STYLE_SUFFIX_RE = /:(scratch|grim)$/;

  function getBaseArtKey(key) {
    return String(key || '').replace(STYLE_SUFFIX_RE, '');
  }

  function getStyledArtKey(baseKey, style, allowStyleChoice) {
    const base = getBaseArtKey(baseKey);
    if (!base) return '';
    if (allowStyleChoice && (style === 'scratch' || style === 'grim')) {
      return base + ':' + style;
    }
    return base;
  }

  function getArtVariantStyle(record) {
    if (!record) return '';
    if (typeof record.key === 'string') {
      const m = record.key.match(STYLE_SUFFIX_RE);
      if (m) return m[1];
    }
    return (record.meta && typeof record.meta.style === 'string') ? record.meta.style : '';
  }

  function groupArtVariants(records) {
    const byBase = new Map();
    for (const rec of (records || [])) {
      if (!rec || typeof rec.key !== 'string') continue;
      const baseKey = getBaseArtKey(rec.key);
      if (!baseKey) continue;
      const isSuffixed = STYLE_SUFFIX_RE.test(rec.key);
      const rawStyle = getArtVariantStyle(rec);
      const slot = rawStyle || '_single';

      let group = byBase.get(baseKey);
      if (!group) {
        group = { baseKey, variants: {}, latest: null, updatedAt: 0 };
        byBase.set(baseKey, group);
      }

      const prev = group.variants[slot];
      if (!prev) {
        group.variants[slot] = rec;
      } else {
        const prevSuffixed = STYLE_SUFFIX_RE.test(prev.key);
        if (
          (isSuffixed && !prevSuffixed) ||
          (isSuffixed === prevSuffixed && (rec.updatedAt || 0) >= (prev.updatedAt || 0))
        ) {
          group.variants[slot] = rec;
        }
      }
    }

    for (const group of byBase.values()) {
      let latest = null;
      let maxTs = -1;
      for (const rec of Object.values(group.variants)) {
        const ts = rec && typeof rec.updatedAt === 'number' ? rec.updatedAt : 0;
        if (ts >= maxTs) {
          maxTs = ts;
          latest = rec;
        }
      }
      group.latest = latest;
      group.updatedAt = maxTs > 0 ? maxTs : 0;
    }

    return Array.from(byBase.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function readOraclePin() {
    try { return (globalScope.localStorage.getItem(ORACLE_PIN_KEY) || '').trim(); } catch (e) { return ''; }
  }

  function saveOraclePin(pin) {
    try {
      const cleaned = typeof pin === 'string' ? pin.trim() : '';
      if (cleaned) globalScope.localStorage.setItem(ORACLE_PIN_KEY, cleaned);
      else globalScope.localStorage.removeItem(ORACLE_PIN_KEY);
    } catch (e) {}
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof globalScope.indexedDB === 'undefined') {
        reject(new Error('IndexedDB недоступна в этом браузере.'));
        return;
      }
      const req = globalScope.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Не удалось открыть хранилище картинок.'));
    });
  }

  async function saveArt(key, blob, meta) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record = { key, blob, meta: meta || {}, updatedAt: Date.now() };
      store.put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error || new Error('Не удалось сохранить картинку.'));
    });
  }

  async function getArt(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      return null;
    }
  }

  async function deleteArt(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      return false;
    }
  }

  async function listArtByPrefix(prefix, limit) {
    const cap = typeof limit === 'number' && limit > 0 ? limit : 12;
    try {
      const db = await openDb();
      const all = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      return all
        .filter((r) => r && typeof r.key === 'string' && r.key.startsWith(prefix))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, cap);
    } catch (e) {
      return [];
    }
  }

  function base64ToBlob(base64, mimeType) {
    const bin = globalScope.atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mimeType || 'image/jpeg' });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => {
      try {
        canvas.toBlob((b) => resolve(b || null), type, quality);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function compressBase64Image(base64, mimeType, maxEdge) {
    const limit = typeof maxEdge === 'number' && maxEdge > 0 ? maxEdge : 960;
    const dataUrl = `data:${mimeType || 'image/jpeg'};base64,${base64}`;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const w = img.naturalWidth || img.width || limit;
          const h = img.naturalHeight || img.height || limit;
          const scale = Math.min(1, limit / Math.max(w, h));
          const tw = Math.max(1, Math.round(w * scale));
          const th = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = tw;
          canvas.height = th;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(base64ToBlob(base64, mimeType));
            return;
          }
          ctx.drawImage(img, 0, 0, tw, th);
          // Пробуем WebP; старый Safari может вернуть null или image/png — тогда JPEG
          let blob = await canvasToBlob(canvas, 'image/webp', 0.82);
          if (!blob || blob.type === 'image/png') {
            blob = await canvasToBlob(canvas, 'image/jpeg', 0.82);
          }
          resolve(blob || base64ToBlob(base64, mimeType));
        } catch (e) {
          resolve(base64ToBlob(base64, mimeType));
        }
      };
      img.onerror = () => resolve(base64ToBlob(base64, mimeType));
      img.src = dataUrl;
    });
  }

  async function shareOrDownloadArt(blob, filenameBase, title) {
    const ext = blob && blob.type === 'image/webp' ? 'webp' : (blob && blob.type === 'image/png' ? 'png' : 'jpg');
    const safeBase = String(filenameBase || 'kaban-art').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48) || 'kaban-art';
    const fname = `${safeBase}.${ext}`;

    if (typeof File === 'function' && navigator.canShare) {
      try {
        const file = new File([blob], fname, { type: blob.type || 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: title || 'Кабан · иллюстрация' });
          return 'shared';
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    return 'downloaded';
  }

  async function requestDraw({ mode, style, subject, extra, aspectRatio, audioBase64, audioMimeType, holderAssembled, pin }) {
    const headers = { 'Content-Type': 'application/json' };
    const activePin = typeof pin === 'string' && pin.trim() ? pin.trim() : readOraclePin();
    if (activePin) headers['X-Oracle-Pin'] = activePin;

    const resp = await fetch('api/draw', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        mode,
        style,
        subject: subject || '',
        extra: extra || '',
        aspectRatio: aspectRatio || undefined,
        audioBase64: audioBase64 || '',
        audioMimeType: audioMimeType || '',
        holderAssembled: typeof holderAssembled === 'boolean' ? holderAssembled : undefined,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (resp.status === 401 || (data && data.authRequired)) {
      saveOraclePin('');
      const err = new Error('Нужен верный пин-код.');
      err.authRequired = true;
      throw err;
    }
    if (!resp.ok || !data || !data.ok || !data.imageBase64) {
      throw new Error((data && data.error) || 'Не удалось нарисовать картинку.');
    }
    return data;
  }

  const api = {
    ORACLE_PIN_KEY,
    readOraclePin,
    saveOraclePin,
    getBaseArtKey,
    getStyledArtKey,
    getArtVariantStyle,
    groupArtVariants,
    saveArt,
    getArt,
    deleteArt,
    listArtByPrefix,
    compressBase64Image,
    shareOrDownloadArt,
    requestDraw,
  };

  globalScope.ArtStore = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
