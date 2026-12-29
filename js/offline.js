import { apiPost } from './api.js';
import { toast } from './utils.js';

const QUEUE_KEY = 'bt_queue_v1';
let syncing = false;

export function getQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveQueue(list) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
  } catch {}
}

export function getQueueCount() {
  return getQueue().length;
}

export function isSyncingQueue() {
  return syncing;
}

export function enqueue(body, label) {
  const list = getQueue();
  list.push({
    id: Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    createdAt: new Date().toISOString(),
    label: label || body.action || 'Transaksi',
    body,
  });
  saveQueue(list);
}

export async function syncQueue(onUpdate) {
  if (syncing || !navigator.onLine) return { synced: 0, remaining: getQueueCount() };
  const list = getQueue();
  if (!list.length) return { synced: 0, remaining: 0 };

  syncing = true;
  if (onUpdate) onUpdate();
  let synced = 0;
  const remaining = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    try {
      const r = await apiPost(item.body);
      if (r && r.ok) {
        synced++;
      } else {
        toast((r && r.error) || `Gagal sinkron: ${item.label}`, true);
      }
    } catch {
      // Koneksi terputus lagi; simpan sisa antrean
      for (let j = i; j < list.length; j++) {
        remaining.push(list[j]);
      }
      break;
    }
  }

  saveQueue(remaining);
  syncing = false;
  if (synced > 0) {
    toast(`${synced} transaksi offline berhasil disinkronkan`);
  }
  if (onUpdate) onUpdate({ synced, remaining: remaining.length });
  return { synced, remaining: remaining.length };
}
