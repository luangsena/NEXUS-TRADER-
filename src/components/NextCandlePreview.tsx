import type { AnalysisResult, CandleChronologyItem } from '../types'

interface Props {
  result: AnalysisResult
}

type GlyphDirection = 'CALL' | 'PUT' | 'WAIT'

interface OHLC {
  open: number
  high: number
  low: number
  close: number
}

interface GlyphProps {
  direction: GlyphDirection
  ohlc?: OHLC | null
  width?: number
  height?: number
  className?: string
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function syntheticOhlc(direction: GlyphDirection): OHLC {
  if (direction === 'CALL') return { open: 0.40, high: 0.72, low: 0.34, close: 0.65 }
  if (direction === 'PUT') return { open: 0.60, high: 0.66, low: 0.28, close: 0.35 }
  return { open: 0.50, high: 0.60, low: 0.40, close: 0.50 }
}

/**
 * Desenho esquemático do próximo candle (corpo + pavios).
 * Verde para alta (CALL), vermelho para baixa (PUT) e cinza apenas para WAIT.
 */
export function NextCandleGlyph({ direction, ohlc, width = 68, height = 88, className }: GlyphProps) {
  const dir: GlyphDirection = direction === 'CALL' || direction === 'PUT' || direction === 'WAIT' ? direction : 'WAIT'
  const isWait = dir === 'WAIT'
  const fill = isWait ? '#94a3b8' : dir === 'CALL' ? '#22c55e' : '#ef4444'
  const stroke = isWait ? '#64748b' : dir === 'CALL' ? '#16a34a' : '#dc2626'
  const src = ohlc && [ohlc.open, ohlc.high, ohlc.low, ohlc.close].every((v) => Number.isFinite(v)) ? ohlc : syntheticOhlc(dir)
  const hi = Math.max(src.open, src.close, src.high, src.low)
  const lo = Math.min(src.open, src.close, src.high, src.low)
  const span = Math.max(1e-6, hi - lo)
  const pad = span * 0.14
  const top = hi + pad
  const bot = lo - pad
  const y = (v: number) => 6 + ((top - v) / Math.max(1e-6, top - bot)) * (height - 12)
  const cx = width / 2
  const bodyW = Math.max(12, width * 0.36)
  const yO = y(src.open)
  const yC = y(src.close)
  const yH = y(src.high)
  const yL = y(src.low)
  const bodyTop = Math.min(yO, yC)
  const rawBodyH = Math.abs(yO - yC)
  const bodyH = isWait ? Math.max(4, Math.min(rawBodyH, 6)) : Math.max(6, rawBodyH)
  const bodyY = isWait ? (height - bodyH) / 2 : bodyTop
  const wickTop = Math.min(yH, bodyY)
  const wickBot = Math.max(yL, bodyY + bodyH)

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={`Candle projetado ${dir}`}>
      <line x1={cx} y1={wickTop} x2={cx} y2={wickBot} stroke={stroke} strokeWidth={3} strokeLinecap="round" strokeDasharray={isWait ? '3 3' : undefined} />
      <rect
        x={cx - bodyW / 2}
        y={bodyY}
        width={bodyW}
        height={bodyH}
        fill={isWait ? 'rgba(148,163,184,0.35)' : fill}
        stroke={stroke}
        strokeWidth={2}
        strokeDasharray={isWait ? '3 3' : undefined}
        rx={2.5}
      />
    </svg>
  )
}

function ChronologyCandleCard({ item, highlight }: { item: CandleChronologyItem; highlight?: boolean }) {
  const dirLabel = item.direction === 'CALL' ? 'ALTA' : item.direction === 'PUT' ? 'BAIXA' : 'NEUTRO'
  const dirTone = item.direction === 'CALL' ? 'text-secondary' : item.direction === 'PUT' ? 'text-destructive' : 'text-muted-foreground'
  const bodyTone = item.color === 'green' ? 'bg-secondary/80' : item.color === 'red' ? 'bg-destructive/80' : 'bg-muted-foreground/50'
  const wickTone = item.color === 'green' ? 'bg-secondary' : item.color === 'red' ? 'bg-destructive' : 'bg-muted-foreground/60'
  const bodyH = Math.max(6, Math.round(clamp(item.bodyPct, 0, 1) * 34))
  const upH = Math.max(2, Math.round(clamp(item.upperPct, 0, 1) * 18))
  const dnH = Math.max(2, Math.round(clamp(item.lowerPct, 0, 1) * 18))
  return (
    <div className={`min-w-[118px] flex-1 rounded-lg border bg-background/50 p-2 ${highlight ? 'border-primary/50 ring-1 ring-primary/30' : 'border-border'}`}>
      <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">{item.label}</p>
      <div className="flex items-end gap-2 mt-1.5">
        <div className="flex flex-col items-center w-4 shrink-0" aria-hidden="true">
          <div className={`w-0.5 ${wickTone}`} style={{ height: upH }} />
          <div className={`w-3 rounded-sm ${bodyTone}`} style={{ height: bodyH }} />
          <div className={`w-0.5 ${wickTone}`} style={{ height: dnH }} />
        </div>
        <div className="text-[9px] leading-tight">
          <p className={`font-bold ${dirTone}`}>{dirLabel}{item.forming ? ' • em formação' : ''}</p>
          <p className="text-muted-foreground">Corpo {Math.round(item.bodyPct * 100)}%</p>
          <p className="text-muted-foreground">Pavios {Math.round(item.upperPct * 100)}% / {Math.round(item.lowerPct * 100)}%</p>
        </div>
      </div>
    </div>
  )
}

export function NextCandlePreview({ result }: Props) {
  const proj = result.nextCandleProjection
  const meta: any = (result.specialists.find((s) => s.id === 'nextCandle')?.meta as any) || {}
  const ohlc = (proj?.projectedOHLC ?? meta.projectedOHLC) as OHLC | undefined

  const dir: GlyphDirection = proj?.direction ?? (result.direction === 'CALL' || result.direction === 'PUT' ? result.direction : 'WAIT')
  const bias = proj?.bias ?? dir
  const color = dir === 'CALL' ? '#22c55e' : dir === 'PUT' ? '#ef4444' : '#94a3b8'
  const biasColor = bias === 'CALL' ? '#22c55e' : bias === 'PUT' ? '#ef4444' : '#94a3b8'

  const src: OHLC = ohlc && [ohlc.open, ohlc.high, ohlc.low, ohlc.close].every((v) => Number.isFinite(v))
    ? ohlc
    : {
        open: proj?.projectedClose ?? 0.5,
        high: proj?.projectedHigh ?? 0.6,
        low: proj?.projectedLow ?? 0.4,
        close: proj?.projectedClose ?? 0.5,
      }

  const all = [src.high, src.low, src.open, src.close]
  const minV = Math.min(...all)
  const maxV = Math.max(...all)
  const pad = Math.max(0.01, (maxV - minV) * 0.25)
  const top = maxV + pad
  const bot = minV - pad
  const H = 220
  const W = 520
  const plotL = 40
  const plotR = W - 20
  const plotT = 20
  const plotB = H - 30
  const y = (v: number) => plotT + ((top - v) / Math.max(0.0001, top - bot)) * (plotB - plotT)
  const x = W / 2
  const candleW = 64
  const refY = (plotT + plotB) / 2

  const isWait = dir === 'WAIT'
  const fill = isWait ? 'rgba(148,163,184,0.25)' : dir === 'CALL' ? '#22c55e' : '#ef4444'
  const stroke = isWait ? '#64748b' : dir === 'CALL' ? '#16a34a' : '#dc2626'
  const yO = y(src.open)
  const yC = y(src.close)
  const yH = y(src.high)
  const yL = y(src.low)
  const bodyTop = isWait ? Math.min(yO, yC) : Math.min(yO, yC)
  const bodyH = isWait ? Math.max(4, Math.min(Math.abs(yO - yC), 8)) : Math.max(8, Math.abs(yO - yC))
  const bodyY = isWait ? refY - bodyH / 2 : bodyTop

  const triggerLabel = proj?.triggerLabel ?? (dir === 'CALL' ? 'Fluxo Comprador (Price Action)' : dir === 'PUT' ? 'Fluxo Vendedor (Price Action)' : 'Sem gatilho confirmado')
  const trendProbable = proj?.trendProbable ?? 'INDEFINIDO'
  const trendExplanation = proj?.trendExplanation ?? ''
  const entryTiming = proj?.entryTiming ?? (dir === 'WAIT' ? 'AGUARDAR' : 'APÓS FECHAMENTO DO CANDLE')
  const zone = proj?.zone
  const projLabel = dir === 'CALL' ? 'PRÓXIMO (ALTA)' : dir === 'PUT' ? 'PRÓXIMO (BAIXA)' : 'PRÓXIMO (AGUARDAR)'
  const confidence = proj?.confidence ?? 0
  const triggerStatus = proj?.triggerStatus ?? (proj?.triggerConfirmed ? 'confirmed' : 'wait')
  const chronology = proj?.chronology ?? null
  const triggerIsForming = chronology?.current?.forming === true
  const triggerStatusLabel = triggerStatus === 'confirmed'
    ? 'CONFIRMADO em candle fechado'
    : triggerStatus === 'provisional'
      ? (triggerIsForming ? 'PROVISÓRIO (depende do fechamento do candle atual)' : 'PROVISÓRIO (padrão aguardando confirmação)')
      : 'AGUARDAR'
  const trigger = triggerStatus === 'provisional'
    ? (triggerIsForming ? 'Gatilho provisório (confirmar no fechamento)' : 'Gatilho provisório (padrão aguardando confirmação)')
    : proj?.triggerConfirmed ? 'Gatilho confirmado' : 'Sem gatilho (aguardar)'
  const tfLabel = result.timeframe && result.timeframe !== 'UNKNOWN' ? ` (${result.timeframe})` : ''
  const playbook = (meta.playbook as Array<{ name: string; direction: string; confirmation: string; invalidation: string }> | undefined) || []

  return (
    <div className="rounded-xl border border-border bg-background/50 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold text-foreground">Prévia visual do próximo candle{tfLabel}</p>
          <p className="text-[10px] text-muted-foreground">Esquema baseado no candle atual + anterior + contexto Price Action (projeção heurística, não é garantia).</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-muted-foreground">Viés: <span style={{ color: biasColor }} className="font-semibold">{bias}</span> • Ação: <span style={{ color }} className="font-semibold">{dir}</span></p>
          <p className="text-[10px] text-muted-foreground">{trigger} • {confidence}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg border border-border bg-muted/20 p-2">
          <p className="text-muted-foreground">Gatilho / padrão principal</p>
          <p className="font-semibold text-foreground">{triggerLabel}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/20 p-2">
          <p className="text-muted-foreground">Tendência provável</p>
          <p className="font-semibold text-foreground">{trendProbable}</p>
        </div>
      </div>

      {chronology && (
        <div className="rounded-lg border border-border bg-muted/10 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-[11px] font-semibold text-foreground">Leitura cronológica (candle atual → anteriores)</p>
            <span className="text-[10px] text-muted-foreground">
              TF: {chronology.timeframeUsed === 'UNKNOWN' ? 'não informado' : chronology.timeframeUsed} • Gatilho: {triggerStatusLabel}
            </span>
          </div>
          <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
            <ChronologyCandleCard item={chronology.current} highlight />
            <ChronologyCandleCard item={chronology.lastClosed} />
            {chronology.previous.map((it) => <ChronologyCandleCard key={it.label} item={it} />)}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
            <div className="rounded-lg border border-border bg-background/40 p-2">
              <p className="text-muted-foreground">Sequência fechada → atual</p>
              <p className="font-semibold text-foreground">{chronology.sequence || 'N/D'}</p>
              <p className="text-muted-foreground mt-0.5">Sequência fechada: {chronology.closedSequence || 'N/D'} • Força: {chronology.sequenceStrength}</p>
            </div>
            <div className="rounded-lg border border-border bg-background/40 p-2">
              <p className="text-muted-foreground">Rumo do mercado (cronologia)</p>
              <p className="font-semibold text-foreground">{chronology.marketDirection}</p>
              <p className="text-muted-foreground mt-0.5 leading-relaxed">{chronology.marketDirectionReason}</p>
            </div>
          </div>
          <p className="text-[10px] text-foreground/80 leading-relaxed"><span className="text-muted-foreground">Atual (0) x último fechado (-1):</span> {chronology.currentVsClosed || 'sem relação clara'}.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
            <div className="rounded-lg border border-border bg-background/40 p-2">
              <p className="text-muted-foreground">Padrões confirmados (-1 — último fechado)</p>
              {chronology.confirmedPatterns.length > 0 ? (
                <ul className="mt-0.5 space-y-0.5">
                  {chronology.confirmedPatterns.slice(0, 3).map((p, i) => (
                    <li key={`c-${i}`} className="text-foreground/90">
                      <span className="font-semibold">{p.name}</span> <span className="text-muted-foreground">({p.direction})</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted-foreground mt-0.5">Nenhum padrão confirmado no último fechado.</p>}
            </div>
            <div className="rounded-lg border border-border bg-background/40 p-2">
              <p className="text-muted-foreground">Padrões provisórios (0 — candle atual)</p>
              {chronology.provisionalPatterns.length > 0 ? (
                <ul className="mt-0.5 space-y-0.5">
                  {chronology.provisionalPatterns.slice(0, 3).map((p, i) => (
                    <li key={`p-${i}`} className="text-foreground/90">
                      <span className="font-semibold">{p.name}</span> <span className="text-muted-foreground">({p.direction})</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted-foreground mt-0.5">Nenhum padrão provisório no candle atual.</p>}
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            <span className="font-semibold text-foreground">Status do gatilho:</span> {triggerStatusLabel} — {chronology.triggerBasis}.{' '}
            <span className="font-semibold text-foreground">Expiração:</span> {chronology.expirationHint}
          </p>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[420px] h-auto rounded-lg bg-slate-950/60 border border-border/60">
          {[0, 1, 2, 3, 4].map((i) => {
            const yy = plotT + (i * (plotB - plotT)) / 4
            return <line key={i} x1={plotL} x2={plotR} y1={yy} y2={yy} stroke="#334155" strokeDasharray="3 4" />
          })}
          <line x1={plotL} x2={plotR} y1={y(src.open)} y2={y(src.open)} stroke="#60a5fa" strokeDasharray="5 4" opacity={0.7} />
          <text x={plotL + 4} y={y(src.open) - 5} fontSize="9" fill="#93c5fd">abertura projetada</text>

          <g>
            <line x1={x} y1={Math.min(yH, bodyY)} x2={x} y2={Math.max(yL, bodyY + bodyH)} stroke={stroke} strokeWidth={3} strokeLinecap="round" strokeDasharray={isWait ? '4 4' : undefined} />
            <rect
              x={x - candleW / 2}
              y={bodyY}
              width={candleW}
              height={bodyH}
              fill={fill}
              stroke={stroke}
              strokeWidth={2.5}
              strokeDasharray={isWait ? '4 4' : undefined}
              rx={4}
            />
            <text x={x} y={plotB + 18} textAnchor="middle" fontSize="12" fontWeight="700" fill={stroke}>{projLabel}</text>
            <text x={plotR} y={plotT + 12} textAnchor="end" fontSize="10" fill="#cbd5e1">{triggerLabel}</text>
          </g>

          {dir !== 'WAIT' && (
            <g>
              <line x1={x + candleW / 2 + 16} y1={refY} x2={plotR - 20} y2={dir === 'CALL' ? plotT + 34 : plotB - 10} stroke={color} strokeWidth={2} strokeDasharray="6 4" opacity={0.75} />
              <text x={plotR - 22} y={dir === 'CALL' ? plotT + 26 : plotB - 16} textAnchor="end" fontSize="10" fontWeight="700" fill={color}>{dir === 'CALL' ? 'ALTA' : 'BAIXA'}</text>
            </g>
          )}
        </svg>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
        <div className="rounded-lg border border-border bg-muted/20 p-2">
          <p className="text-muted-foreground">Cenário principal</p>
          <p className="font-semibold" style={{ color }}>{dir === 'CALL' ? 'COMPRA (CALL)' : dir === 'PUT' ? 'VENDA (PUT)' : 'AGUARDAR (WAIT)'}</p>
          <p className="text-muted-foreground mt-1">Força: <span className="text-foreground font-medium">{proj?.magnitude ?? 'N/D'}</span> • Entrada: <span className="text-foreground font-medium">{entryTiming}</span></p>
        </div>
        <div className="rounded-lg border border-border bg-muted/20 p-2">
          <p className="text-muted-foreground">O que confirma</p>
          <p className="text-foreground/90 leading-relaxed">{proj?.whatConfirms?.[0] ?? 'Aguardar confirmação no fechamento.'}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/20 p-2">
          <p className="text-muted-foreground">O que invalida</p>
          <p className="text-foreground/90 leading-relaxed">{proj?.whatInvalidates?.[0] ?? 'Romper a referência contrária.'}</p>
        </div>
      </div>

      {trendExplanation && (
        <div className="rounded-lg border border-border bg-muted/10 p-2.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Tendência provável: {trendProbable}</p>
          <p className="text-[11px] text-foreground/90 leading-relaxed mt-1">{trendExplanation}</p>
        </div>
      )}

      {zone && zone.type !== 'none' && (
        <div className="rounded-lg border border-border bg-muted/10 p-2.5 text-[11px]">
          <span className="text-muted-foreground">Zona: </span>
          <span className="font-semibold text-foreground">{zone.label}</span>
          {zone.touched ? <span className="text-muted-foreground"> • tocada</span> : null}
          {zone.signal ? <span className="text-foreground"> • {zone.signal}</span> : null}
        </div>
      )}

      {playbook.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/10 p-3">
          <p className="text-[11px] font-semibold text-foreground mb-2">Guia de padrões detectados (candle atual/anterior)</p>
          <div className="space-y-1.5">
            {playbook.slice(0, 4).map((p, i) => (
              <div key={i} className="text-[10px] text-muted-foreground leading-relaxed">
                <span className={`font-semibold ${p.direction === 'CALL' ? 'text-secondary' : p.direction === 'PUT' ? 'text-destructive' : 'text-foreground/80'}`}>{p.name}</span>
                <span className="text-foreground/70"> → {p.direction}</span>
                <span> | confirma: {p.confirmation}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
