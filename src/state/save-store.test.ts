import { describe, expect, it, vi } from 'vitest'

import {
  caseSaveKey,
  getCaseStorage,
  hasRestorableProgress,
  loadCaseProgress,
  saveCaseProgress,
  type SavedProgress,
} from './save-store'

const progress: SavedProgress = {
  startedAt: '2026-09-24T02:00:00.000Z',
  currentEvidenceId: 'moved-desk',
  selectedTool: 'side-light',
  discoveredClueIds: ['desk-leg-fresh-scrape'],
  deductionNodeIds: ['desk-leg-fresh-scrape'],
  deductionRelations: [],
  unlockedConclusionIds: ['desk-was-moved'],
  viewedHintLevels: { 'desk-chain-hint': 1 },
  failedSubmissions: 0,
}

describe('case save store', () => {
  it('往返保存并恢复版本化调查进度', () => {
    const storage = createMemoryStorage()
    const savedAt = new Date('2026-09-24T03:00:00.000Z')

    const saved = saveCaseProgress(
      storage,
      'vanished-tenant',
      '0.1.0',
      progress,
      savedAt,
    )
    const revision = storage.getItem(caseSaveKey('vanished-tenant'))

    expect(saved).toEqual({ ok: true, revision })
    expect(
      loadCaseProgress(storage, 'vanished-tenant', '0.1.0', savedAt),
    ).toEqual({
      status: 'restored',
      progress,
      savedAt: savedAt.toISOString(),
      revision,
    })
    expect(hasRestorableProgress(storage, 'vanished-tenant', '0.1.0')).toBe(
      true,
    )
  })

  it('隔离损坏存档并启动新进度', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    storage.setItem(key, '{broken json')

    const result = loadCaseProgress(
      storage,
      'vanished-tenant',
      '0.1.0',
      new Date(42),
    )

    expect(result).toEqual({
      status: 'recovered',
      backupKey: `${key}:corrupt:42`,
      revision: null,
    })
    expect(storage.getItem(key)).toBeNull()
    expect(storage.getItem(`${key}:corrupt:42`)).toBe('{broken json')
  })

  it('为旧存档补充空的推理关系', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    const legacyProgress: Record<string, unknown> = { ...progress }
    delete legacyProgress.deductionRelations
    delete legacyProgress.viewedHintLevels
    delete legacyProgress.failedSubmissions
    storage.setItem(
      key,
      JSON.stringify({
        saveSchemaVersion: 1,
        savedAt: '2026-09-24T03:00:00.000Z',
        caseId: 'vanished-tenant',
        caseContentVersion: '0.1.0',
        payload: legacyProgress,
      }),
    )

    expect(loadCaseProgress(storage, 'vanished-tenant', '0.1.0')).toMatchObject(
      {
        status: 'restored',
        progress: { deductionRelations: [] },
      },
    )
  })

  it('版本不兼容但内容完整时保留原始存档，不隔离为坏档', () => {
    const storage = createMemoryStorage()
    saveCaseProgress(storage, 'vanished-tenant', '0.1.0', progress)
    const key = caseSaveKey('vanished-tenant')
    const raw = storage.getItem(key)
    expect(loadCaseProgress(storage, 'vanished-tenant', '0.2.0')).toEqual({
      status: 'incompatible',
      savedVersion: '0.1.0',
      revision: raw,
    })
    expect(storage.getItem(key)).toBe(raw)
    expect(storage.length).toBe(1)
    expect(hasRestorableProgress(storage, 'vanished-tenant', '0.2.0')).toBe(
      false,
    )
    expect(hasRestorableProgress(storage, 'vanished-tenant', '0.1.0')).toBe(
      true,
    )
  })

  it('内容已损坏时，即使存档版本不同也不误报为仅版本不兼容', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    saveCaseProgress(storage, 'vanished-tenant', '0.1.0', progress)
    const broken = JSON.stringify({
      ...JSON.parse(storage.getItem(key)!),
      payload: null,
    })
    storage.setItem(key, broken)
    expect(
      loadCaseProgress(storage, 'vanished-tenant', '0.2.0', new Date(42)),
    ).toEqual({
      status: 'recovered',
      backupKey: `${key}:corrupt:42`,
      revision: null,
    })
    expect(storage.getItem(`${key}:corrupt:42`)).toBe(broken)
  })

  it('写入失败时返回错误而不是抛出', () => {
    const storage = createMemoryStorage()
    storage.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }

    expect(
      saveCaseProgress(storage, 'vanished-tenant', '0.1.0', progress),
    ).toMatchObject({ ok: false })
  })

  it('浏览器拒绝访问存储时，读取和写入均返回错误状态', () => {
    const error = new DOMException('Access denied', 'SecurityError')
    const storage = createMemoryStorage()
    storage.getItem = () => {
      throw error
    }
    const localStorageGetter = vi
      .spyOn(window, 'localStorage', 'get')
      .mockImplementation(() => {
        throw error
      })

    try {
      expect(getCaseStorage()).toBeUndefined()
      for (const unavailable of [undefined, storage]) {
        expect(
          loadCaseProgress(unavailable, 'vanished-tenant', '0.1.0'),
        ).toEqual({ status: 'error' })
        expect(
          hasRestorableProgress(unavailable, 'vanished-tenant', '0.1.0'),
        ).toBe(false)
        expect(
          saveCaseProgress(
            unavailable,
            'vanished-tenant',
            '0.1.0',
            progress,
            undefined,
            null,
          ),
        ).toMatchObject({ ok: false })
      }
    } finally {
      localStorageGetter.mockRestore()
    }
  })

  it('拒绝写入无效进度并保留之前的存档', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    saveCaseProgress(storage, 'vanished-tenant', '0.1.0', progress)
    const revision = storage.getItem(key)

    expect(
      saveCaseProgress(storage, 'vanished-tenant', '0.1.0', {
        ...progress,
        failedSubmissions: -1,
      }),
    ).toMatchObject({ ok: false })
    expect(storage.getItem(key)).toBe(revision)
  })

  it('阻止旧标签页覆盖新存档，并允许从最新版本继续保存', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    const now = new Date('2026-09-24T03:00:00.000Z')

    expect(loadCaseProgress(storage, 'vanished-tenant', '0.1.0')).toEqual({
      status: 'fresh',
      revision: null,
    })
    expect(
      saveCaseProgress(
        storage,
        'vanished-tenant',
        '0.1.0',
        progress,
        now,
        null,
      ),
    ).toMatchObject({ ok: true })
    const originalRevision = storage.getItem(key)
    const updated = { ...progress, selectedTool: 'ultraviolet' as const }
    expect(
      saveCaseProgress(
        storage,
        'vanished-tenant',
        '0.1.0',
        updated,
        now,
        originalRevision,
      ),
    ).toMatchObject({ ok: true })
    const newerRevision = storage.getItem(key)

    expect(
      saveCaseProgress(
        storage,
        'vanished-tenant',
        '0.1.0',
        progress,
        now,
        originalRevision,
      ),
    ).toEqual({ ok: false, conflict: true })
    expect(
      saveCaseProgress(
        storage,
        'vanished-tenant',
        '0.1.0',
        progress,
        now,
        null,
      ),
    ).toEqual({ ok: false, conflict: true })
    expect(storage.getItem(key)).toBe(newerRevision)
    expect(loadCaseProgress(storage, 'vanished-tenant', '0.1.0')).toMatchObject(
      {
        status: 'restored',
        progress: updated,
        revision: newerRevision,
      },
    )
  })

  it('备份失败时保留损坏存档并报告错误', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    storage.setItem(key, '{broken json')
    storage.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }

    expect(
      loadCaseProgress(storage, 'vanished-tenant', '0.1.0', new Date(42)),
    ).toEqual({ status: 'error' })
    expect(storage.getItem(key)).toBe('{broken json')
  })

  it('保留了备份但无法删除旧键时，以旧值作为版本凭据', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    const backupKey = `${key}:corrupt:42`
    storage.setItem(key, '{broken json')
    storage.removeItem = () => {
      throw new DOMException('Access denied', 'SecurityError')
    }

    expect(
      loadCaseProgress(storage, 'vanished-tenant', '0.1.0', new Date(42)),
    ).toEqual({
      status: 'recovered',
      backupKey,
      revision: '{broken json',
    })
    expect(storage.getItem(key)).toBe('{broken json')
    expect(storage.getItem(backupKey)).toBe('{broken json')
  })

  it('隔离坏档时保留其他标签已写入的新存档', () => {
    const storage = createMemoryStorage()
    const key = caseSaveKey('vanished-tenant')
    const backupKey = `${key}:corrupt:42`
    saveCaseProgress(storage, 'vanished-tenant', '0.1.0', progress)
    const replacement = storage.getItem(key)!
    storage.setItem(key, '{broken json')
    const setItem = storage.setItem.bind(storage)
    storage.setItem = (storageKey, value) => {
      setItem(storageKey, value)
      if (storageKey === backupKey) setItem(key, replacement)
    }

    expect(
      loadCaseProgress(storage, 'vanished-tenant', '0.1.0', new Date(42)),
    ).toEqual({ status: 'error' })
    expect(storage.getItem(key)).toBe(replacement)
    expect(storage.getItem(backupKey)).toBe('{broken json')
  })
})

function createMemoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key)
    },
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
}
