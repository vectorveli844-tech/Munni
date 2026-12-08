import type { RegionId, RecordedRouteItem, TrailReportItem, LodgeBookingItem } from '../types/nepal';

const DB_NAME = 'himaltrail_offline_db';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('map_packs')) {
        db.createObjectStore('map_packs', { keyPath: 'region' });
      }
      if (!db.objectStoreNames.contains('local_routes')) {
        db.createObjectStore('local_routes', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('local_reports')) {
        db.createObjectStore('local_reports', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('local_bookings')) {
        db.createObjectStore('local_bookings', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineMapPack(region: RegionId, payload: unknown): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('map_packs', 'readwrite');
      tx.objectStore('map_packs').put({
        region,
        cachedAtMs: Date.now(),
        payload,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(`himaltrail_pack_${region}`, String(Date.now()));
  }
}

export async function removeOfflineMapPack(region: RegionId): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('map_packs', 'readwrite');
      tx.objectStore('map_packs').delete(region);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.removeItem(`himaltrail_pack_${region}`);
  }
}

export async function getCachedMapPacks(): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  try {
    const db = await openDb();
    const rows = await new Promise<{ region: string; cachedAtMs: number }[]>((resolve, reject) => {
      const tx = db.transaction('map_packs', 'readonly');
      const req = tx.objectStore('map_packs').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    rows.forEach((r) => {
      result[r.region] = r.cachedAtMs;
    });
  } catch {
    // Fallback to localStorage keys
    (['khumbu', 'annapurna', 'langtang', 'pokhara', 'manaslu', 'mustang'] as RegionId[]).forEach((r) => {
      const ts = localStorage.getItem(`himaltrail_pack_${r}`);
      if (ts) result[r] = Number(ts);
    });
  }
  return result;
}

export async function saveLocalRoute(route: RecordedRouteItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('local_routes', 'readwrite');
      tx.objectStore('local_routes').put(route);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback noop
  }
}

export async function getLocalRoutes(): Promise<RecordedRouteItem[]> {
  try {
    const db = await openDb();
    return await new Promise<RecordedRouteItem[]>((resolve, reject) => {
      const tx = db.transaction('local_routes', 'readonly');
      const req = tx.objectStore('local_routes').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveLocalReport(report: TrailReportItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('local_reports', 'readwrite');
      tx.objectStore('local_reports').put(report);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback noop
  }
}

export async function getLocalReports(): Promise<TrailReportItem[]> {
  try {
    const db = await openDb();
    return await new Promise<TrailReportItem[]>((resolve, reject) => {
      const tx = db.transaction('local_reports', 'readonly');
      const req = tx.objectStore('local_reports').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveLocalBooking(booking: LodgeBookingItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('local_bookings', 'readwrite');
      tx.objectStore('local_bookings').put(booking);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback noop
  }
}

export async function getLocalBookings(): Promise<LodgeBookingItem[]> {
  try {
    const db = await openDb();
    return await new Promise<LodgeBookingItem[]>((resolve, reject) => {
      const tx = db.transaction('local_bookings', 'readonly');
      const req = tx.objectStore('local_bookings').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}
