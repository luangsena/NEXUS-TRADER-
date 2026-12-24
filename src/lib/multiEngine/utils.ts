import { CONFIG } from './config'
import type { BiasDirection, EngineId, EngineOutput, EngineResult } from './types'
import type { Direction } from '../engine/types'

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
export const round = (v: number, digits = 2): number => {
  const p = 10 ** digits
  return Math.round(v * p) / p
}
export const avg = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0)
export const finiteOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
export const pct = (a: number, b: number): number => (b === 0 ? 0 : (a / b) * 100)

export function uniqStrings(list: string[], max = 12): string[] {
  const out: string[] = []
  for (const s of list) {
    const t = String(s || '').trim()
    if (!t || out.includes(t)) continue
    out.push(t)
    if (out.length >= max) break
  }
  return out
}

export function directionToBias(dir: Direction | string | null | undefined): BiasDirection {
  if (dir === 'CALL' || dir === 'BUY') return 'bullish'
  if (dir === 'PUT' || dir === 'SELL') return 'bearish'
  return 'neutral'
}

export function biasToDirection(bias: BiasDirection | string | null | undefined): Direction {
  if (bias === 'bullish') return 'CALL'
  if (bias === 'bearish') return 'PUT'
  return 'WAIT'
}

export function biasSign(bias: BiasDirection): 1 | -1 | 0 {
  return bias === 'bullish' ? 1 : bias === 'bearish' ? -1 : 0
}

export function biasFromSigned(score: number, threshold = 0.08): BiasDirection {
  if (score > threshold) return 'bullish'
  if (score < -threshold) return 'bearish'
  return 'neutral'
}

export function signedFromDirection(dir: Direction, strength: number): number {
  const s = clamp(Math.abs(strength), 0, 1)
  return dir === 'CALL' ? s : dir === 'PUT' ? -s : 0
}

export function engineResult<T>(engineId: EngineId, startedAt: number, output: EngineOutput<T>): EngineResult<T> {
  return {
    engineId,
    engineName: CONFIG.engineNames[engineId],
    engineVersion: CONFIG.engineVersions[engineId],
    durationMs: Math.max(0, Date.now() - startedAt),
    status: output.status,
    data: output.data,
    bias: output.bias,
    biasScore: clamp(output.biasScore, -100, 100),
    confidence: clamp(output.confidence, 0, 100),
    dataQuality: clamp(output.dataQuality, 0, 100),
    usedData: output.usedData ?? [],
    unavailableData: output.unavailableData ?? [],
    limitations: output.limitations ?? [],
    warnings: output.warnings ?? [],
    evidence: output.evidence ?? [],
    error: output.error,
  }
}

export function failedEngineResult<T>(
  engineId: EngineId,
  startedAt: number,
  status: 'error' | 'timeout' | 'insufficient_data',
  message: string,
  dataQuality = 0,
): EngineResult<T> {
  return {
    engineId,
    engineName: CONFIG.engineNames[engineId],
    engineVersion: CONFIG.engineVersions[engineId],
    durationMs: Math.max(0, Date.now() - startedAt),
    status,
    data: null,
    bias: 'no_edge',
    biasScore: 0,
    confidence: 0,
    dataQuality,
    usedData: [],
    unavailableData: [],
    limitations: [message],
    warnings: [message],
    evidence: [],
    error: message,
  }
}

export function engineResultFromUnknown(
  engineId: EngineId,
  value: EngineResult<unknown> | null | undefined,
  message: string,
): EngineResult<unknown> {
  if (value) return value
  return {
    engineId,
    engineName: CONFIG.engineNames[engineId],
    engineVersion: CONFIG.engineVersions[engineId],
    durationMs: 0,
    status: 'insufficient_data',
    data: null,
    bias: 'no_edge',
    biasScore: 0,
    confidence: 0,
    dataQuality: 0,
    usedData: [],
    unavailableData: [],
    limitations: [message],
    warnings: [message],
    evidence: [],
  }
}

export function makeTimeoutError(label: string): Error {
  const err = new Error(`Motor ${label} excedeu o tempo limite.`)
  err.name = 'TimeoutError'
  return err
}

/** Executa uma função (sync ou async) com timeout cooperativo via Promise.race. */
export async function runWithTimeout<T>(fn: () => T | Promise<T>, timeoutMs: number, label: string): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return await Promise.resolve().then(fn)
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    return await Promise.race([
      Promise.resolve().then(fn),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(makeTimeoutError(label)), timeoutMs)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function stableHash(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

export function makeAnalysisId(time: Date, seed: string): string {
  const ts = Math.max(0, time.getTime()).toString(36)
  return `NEX-ME-${ts}-${stableHash(seed)}`.slice(0, 48)
}

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

export function safePctChange(a: number, b: number): number | null {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null
  return ((a - b) / Math.abs(b)) * 100
}

export const defaultTimeoutMs = CONFIG.defaultTimeoutMs
