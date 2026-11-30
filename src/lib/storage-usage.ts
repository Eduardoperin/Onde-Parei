/** Typical per-origin localStorage quota in browsers (~5 MB of UTF-16 chars). */
export const LOCAL_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024;

export interface StorageUsage {
  totalBytes: number;
  appBytes: number;
  keys: number;
}

/** Approximate localStorage usage: each JS string char is stored as 2 bytes (UTF-16). */
export function measureLocalStorage(appKey: string): StorageUsage {
  let totalBytes = 0;
  let appBytes = 0;
  const ls = window.localStorage;
  for (let i = 0; i < ls.length; i++) {
    const key = ls.key(i);
    if (key === null) continue;
    const bytes = (key.length + (ls.getItem(key)?.length ?? 0)) * 2;
    totalBytes += bytes;
    if (key === appKey) appBytes += bytes;
  }
  return { totalBytes, appBytes, keys: ls.length };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2).replace(".", ",")} MB`;
}
