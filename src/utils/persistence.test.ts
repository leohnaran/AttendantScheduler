import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveToDatabase, loadFromDatabase, clearDatabase } from './persistence';

interface MockIDBOptions {
  failOpen?: boolean;
  failTx?: boolean;
  failGet?: boolean;
  storeExists?: boolean;
}

function createMockIndexedDB(options: MockIDBOptions = {}) {
  const storeData = new Map<string, unknown>();
  const createdStores: string[] = [];

  const mockIndexedDB = {
    open: vi.fn(() => {
      const request: Record<string, unknown> = {
        result: null,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      };

      const db = {
        objectStoreNames: {
          contains: (name: string) =>
            Boolean(options.storeExists) || createdStores.includes(name),
        },
        createObjectStore: vi.fn((name: string) => {
          createdStores.push(name);
        }),
        transaction: vi.fn((_storeName: string, _mode: string) => {
          const tx: Record<string, unknown> = {
            error: null,
            oncomplete: null,
            onerror: null,
            objectStore: () => ({
              put: (val: unknown, key: string) => {
                queueMicrotask(() => {
                  if (options.failTx) {
                    tx.error = new Error('Write transaction failed');
                    if (typeof tx.onerror === 'function') tx.onerror();
                  } else {
                    storeData.set(key, val);
                    if (typeof tx.oncomplete === 'function') tx.oncomplete();
                  }
                });
              },
              get: (key: string) => {
                const getReq: Record<string, unknown> = {
                  result: undefined,
                  error: null,
                  onsuccess: null,
                  onerror: null,
                };
                queueMicrotask(() => {
                  if (options.failGet) {
                    getReq.error = new Error('Read request failed');
                    if (typeof getReq.onerror === 'function') getReq.onerror();
                  } else {
                    getReq.result = storeData.get(key);
                    if (typeof getReq.onsuccess === 'function') getReq.onsuccess();
                  }
                });
                return getReq;
              },
              delete: (key: string) => {
                queueMicrotask(() => {
                  if (options.failTx) {
                    tx.error = new Error('Delete transaction failed');
                    if (typeof tx.onerror === 'function') tx.onerror();
                  } else {
                    storeData.delete(key);
                    if (typeof tx.oncomplete === 'function') tx.oncomplete();
                  }
                });
              },
            }),
          };
          return tx;
        }),
      };

      queueMicrotask(() => {
        if (options.failOpen) {
          request.error = new Error('IndexedDB open failed');
          if (typeof request.onerror === 'function') request.onerror();
          return;
        }
        request.result = db;
        if (typeof request.onupgradeneeded === 'function') {
          request.onupgradeneeded({ target: request });
        }
        if (typeof request.onsuccess === 'function') {
          request.onsuccess();
        }
      });

      return request;
    }),
  };

  return { mockIndexedDB, storeData, createdStores };
}

describe('persistence (IndexedDB wrapper)', () => {
  const originalIndexedDB = globalThis.indexedDB;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'indexedDB', {
      value: originalIndexedDB,
      configurable: true,
      writable: true,
    });
  });

  it('saves, loads, and clears schedule data in IndexedDB', async () => {
    const { mockIndexedDB, createdStores } = createMockIndexedDB();
    Object.defineProperty(globalThis, 'indexedDB', {
      value: mockIndexedDB,
      configurable: true,
      writable: true,
    });

    const sample = { lastUpdated: 123456, personnel: [], assignments: {} };

    await saveToDatabase(sample);
    expect(createdStores).toContain('ScheduleData');

    const loaded = await loadFromDatabase();
    expect(loaded).toEqual(sample);

    await clearDatabase();
    const afterClear = await loadFromDatabase();
    expect(afterClear).toBeUndefined();
  });

  it('skips saving when data is null or undefined', async () => {
    const { mockIndexedDB } = createMockIndexedDB();
    Object.defineProperty(globalThis, 'indexedDB', {
      value: mockIndexedDB,
      configurable: true,
      writable: true,
    });

    await saveToDatabase(null);
    await saveToDatabase(undefined);
    expect(mockIndexedDB.open).not.toHaveBeenCalled();
  });

  it('handles database open failures gracefully across save, load, and clear', async () => {
    const { mockIndexedDB } = createMockIndexedDB({ failOpen: true });
    Object.defineProperty(globalThis, 'indexedDB', {
      value: mockIndexedDB,
      configurable: true,
      writable: true,
    });

    await expect(saveToDatabase({ lastUpdated: 1 })).resolves.toBeUndefined();
    await expect(loadFromDatabase()).resolves.toBeNull();
    await expect(clearDatabase()).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledTimes(3);
  });

  it('handles transaction and read errors gracefully', async () => {
    const { mockIndexedDB } = createMockIndexedDB({ failTx: true, failGet: true });
    Object.defineProperty(globalThis, 'indexedDB', {
      value: mockIndexedDB,
      configurable: true,
      writable: true,
    });

    await expect(saveToDatabase({ lastUpdated: 2 })).rejects.toThrow('Write transaction failed');
    await expect(loadFromDatabase()).rejects.toThrow('Read request failed');
    await expect(clearDatabase()).rejects.toThrow('Delete transaction failed');
  });
});
