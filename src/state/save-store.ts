import { z } from 'zod'

import { RelationKindSchema, ToolIdSchema } from '../cases/schema'

const CURRENT_SAVE_SCHEMA_VERSION = 1
const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '存档包含无效 ID')

export const SavedProgressSchema = z.object({
  startedAt: z
    .string()
    .datetime()
    .default(() => new Date().toISOString()),
  currentEvidenceId: idSchema,
  selectedTool: ToolIdSchema,
  discoveredClueIds: z.array(idSchema),
  deductionNodeIds: z.array(idSchema),
  deductionRelations: z
    .array(
      z.object({
        from: idSchema,
        to: idSchema,
        kind: RelationKindSchema,
      }),
    )
    .default([]),
  unlockedConclusionIds: z.array(idSchema),
  viewedHintLevels: z
    .record(idSchema, z.number().int().min(0).max(3))
    .default({}),
  failedSubmissions: z.number().int().nonnegative().default(0),
  completedAt: z.string().datetime().optional(),
  rating: z
    .object({
      score: z.number().int().nonnegative(),
      grade: z.enum(['S', 'A', 'B', 'C']),
      discoveredClues: z.number().int().nonnegative(),
      totalClues: z.number().int().nonnegative(),
      viewedHintLevels: z.number().int().nonnegative(),
      failedSubmissions: z.number().int().nonnegative(),
      elapsedMinutes: z.number().int().nonnegative(),
    })
    .optional(),
})

export const SaveEnvelopeSchema = z.object({
  saveSchemaVersion: z.literal(CURRENT_SAVE_SCHEMA_VERSION),
  savedAt: z.string().datetime(),
  caseId: idSchema,
  caseContentVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
  payload: SavedProgressSchema,
})

export type SavedProgress = z.infer<typeof SavedProgressSchema>
export type SaveEnvelope = z.infer<typeof SaveEnvelopeSchema>

export type LoadProgressResult =
  | { status: 'fresh'; revision: null }
  | {
      status: 'restored'
      progress: SavedProgress
      savedAt: string
      revision: string
    }
  | { status: 'recovered'; backupKey: string; revision: string | null }
  | { status: 'incompatible'; savedVersion: string; revision: string }
  | { status: 'error' }

export type SaveProgressResult =
  | { ok: true; revision: string }
  | { ok: false; conflict: true }
  | { ok: false; error: unknown }

export function getCaseStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

export function caseSaveKey(caseId: string) {
  return `evidence-bureau:save:${caseId}`
}

export function saveCaseProgress(
  storage: Storage | undefined,
  caseId: string,
  caseContentVersion: string,
  progress: SavedProgress,
  now = new Date(),
  expectedRevision?: string | null,
): SaveProgressResult {
  try {
    if (!storage) throw new Error('浏览器存储不可用')

    const key = caseSaveKey(caseId)
    const envelope = SaveEnvelopeSchema.parse({
      saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      savedAt: now.toISOString(),
      caseId,
      caseContentVersion,
      payload: progress,
    })

    if (
      expectedRevision !== undefined &&
      storage.getItem(key) !== expectedRevision
    ) {
      return { ok: false, conflict: true }
    }

    const revision = JSON.stringify(envelope)
    storage.setItem(key, revision)
    return { ok: true, revision }
  } catch (error) {
    return { ok: false, error }
  }
}

export function loadCaseProgress(
  storage: Storage | undefined,
  caseId: string,
  caseContentVersion: string,
  now = new Date(),
): LoadProgressResult {
  const result = inspectCaseProgress(storage, caseId, caseContentVersion)
  if (result.status !== 'invalid') return result
  if (!storage) return { status: 'error' }
  return quarantineInvalidSave(
    storage,
    caseSaveKey(caseId),
    result.revision,
    now,
  )
}

// 入口页和版本提示只读检查，进入调查时才隔离真正无法解析的存档。
export function inspectCaseProgress(
  storage: Storage | undefined,
  caseId: string,
  caseContentVersion: string,
):
  | Exclude<LoadProgressResult, { status: 'recovered' }>
  | {
      status: 'invalid'
      revision: string
    } {
  if (!storage) return { status: 'error' }

  const key = caseSaveKey(caseId)
  let raw: string | null
  try {
    raw = storage.getItem(key)
  } catch {
    return { status: 'error' }
  }
  if (raw === null) return { status: 'fresh', revision: null }

  try {
    const envelope = SaveEnvelopeSchema.parse(JSON.parse(raw))
    if (envelope.caseId !== caseId) return { status: 'invalid', revision: raw }
    if (envelope.caseContentVersion !== caseContentVersion) {
      return {
        status: 'incompatible',
        savedVersion: envelope.caseContentVersion,
        revision: raw,
      }
    }
    return {
      status: 'restored',
      progress: envelope.payload,
      savedAt: envelope.savedAt,
      revision: raw,
    }
  } catch {
    return { status: 'invalid', revision: raw }
  }
}

export function hasRestorableProgress(
  storage: Storage | undefined,
  caseId: string,
  caseContentVersion: string,
) {
  return (
    inspectCaseProgress(storage, caseId, caseContentVersion).status ===
    'restored'
  )
}

function quarantineInvalidSave(
  storage: Storage,
  key: string,
  raw: string,
  now: Date,
): LoadProgressResult {
  const backupKey = `${key}:corrupt:${now.getTime()}`
  try {
    storage.setItem(backupKey, raw)
    if (storage.getItem(key) !== raw) return { status: 'error' }
  } catch {
    return { status: 'error' }
  }

  try {
    storage.removeItem(key)
  } catch {
    return { status: 'recovered', backupKey, revision: raw }
  }
  return { status: 'recovered', backupKey, revision: null }
}
