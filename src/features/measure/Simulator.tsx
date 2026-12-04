import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { PvPlot, type PvState } from '@/charts/PvPlot.tsx'
import { fmt0, fmtE } from '@/engine/format.ts'
import { couplingState, COUPLING_LABEL } from '@/engine/phenotype.ts'
import { NO_CHANGE, PRESETS, project, type Scenario } from '@/engine/simulate.ts'
import { cn } from '@/lib/cn.ts'
import { Sheet } from '@/ui/Sheet.tsx'

const pctLabel = (f: number): string => {
  const p = Math.round((f - 1) * 100)
  return p === 0 ? 'sin cambio' : `${p > 0 ? '+' : '−'}${Math.abs(p)}%`
}

function Slider({
  label,
  hint,
  swatch,
  value,
  onChange,
  min,
  max,
}: {
  label: string
  hint: string
  swatch?: 'art' | 'ven'
  value: number
  onChange: (v: number) => void
  min: number
  max: number
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-1.5 font-[620]">
          {swatch && <span className={cn('key', swatch === 'art' ? 'key-art' : 'key-ven')} />}
          {label}
        </span>
        <span className="num text-sm font-[650]">{pctLabel(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        className="sim-range mt-2 w-full"
        aria-valuetext={pctLabel(value)}
      />
      <span className="mt-0.5 block text-xs text-ink-3">{hint}</span>
    </label>
  )
}

/**
 * "What if": move afterload, contractility or filling and watch the crossing
 * point of the two lines move. A teaching model, said so on its face.
 */
export function SimulatorSheet({
  open,
  onOpenChange,
  base,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  base: PvState
}) {
  const [s, setS] = useState<Scenario>(NO_CHANGE)
  useEffect(() => {
    if (open) setS(NO_CHANGE)
  }, [open])

  const p = project(base, s)
  const changed = s.eaFactor !== 1 || s.eesFactor !== 1 || s.edvFactor !== 1
  const baseSv = base.edv - base.esv
  const projected: PvState | null = p
    ? {
        edv: p.edv,
        esv: p.esv,
        v0: p.v0,
        esp: p.esp,
        sbp: p.sbp,
        // The model does not predict diastolic pressure: keep its proportion to the systolic.
        dbp: base.dbp * (p.sbp / base.sbp),
        ea: p.ea,
        ees: p.ees,
      }
    : null

  const rows: [string, string, string][] = p
    ? [
        ['Ea/Ees', fmtE(base.ea / base.ees), fmtE(p.vac)],
        ['Volumen sistólico', `${fmt0(baseSv)} mL`, `${fmt0(p.sv)} mL`],
        ['PAS estimada', `${fmt0(base.sbp)} mmHg`, `${fmt0(p.sbp)} mmHg`],
        ['FEVI', `${Math.round((baseSv / base.edv) * 100)}%`, `${Math.round(p.ef * 100)}%`],
        ['Trabajo útil', `${Math.round((1 / (1 + base.ea / base.ees / 2)) * 100)}%`, `${Math.round(p.efficiency * 100)}%`],
      ]
    : []

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Probar un cambio"
      description="Mové la poscarga, la contractilidad o el llenado y mirá adónde se va el punto de cruce."
      tall
    >
      <div className="flex flex-col gap-5">
        <div className="sheet p-3">
          {projected ? <PvPlot state={projected} ghost={changed ? base : undefined} compact /> : null}
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ejemplos">
          {PRESETS.map((preset) => {
            const on =
              preset.scenario.eaFactor === s.eaFactor &&
              preset.scenario.eesFactor === s.eesFactor &&
              preset.scenario.edvFactor === s.edvFactor
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={on}
                title={preset.note}
                className="chip"
                onClick={() => setS(preset.scenario)}
              >
                {preset.label}
              </button>
            )
          })}
          <button type="button" className="chip border-dashed" onClick={() => setS(NO_CHANGE)} disabled={!changed}>
            <RotateCcw />
            Volver a lo medido
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <Slider
            label="Poscarga (Ea)"
            swatch="art"
            hint="Sube con vasopresores y con taquicardia; baja con vasodilatadores y, en quien responde, con volumen."
            value={s.eaFactor}
            onChange={(v) => setS({ ...s, eaFactor: v })}
            min={0.5}
            max={1.75}
          />
          <Slider
            label="Contractilidad (Ees)"
            swatch="ven"
            hint="Sube con inotrópicos. La noradrenalina también puede subirla, además de la Ea."
            value={s.eesFactor}
            onChange={(v) => setS({ ...s, eesFactor: v })}
            min={0.5}
            max={1.75}
          />
          <Slider
            label="Llenado (volumen telediastólico)"
            hint="Sube solo si el paciente responde a volumen: confirmalo con una prueba dinámica."
            value={s.edvFactor}
            onChange={(v) => setS({ ...s, edvFactor: v })}
            min={0.8}
            max={1.3}
          />
        </div>

        {p ? (
          <table className="sheet w-full overflow-hidden text-sm">
            <thead>
              <tr className="border-b border-rule text-left">
                <th className="label-form px-3.5 py-2 font-[620]">Según el modelo</th>
                <th className="label-form px-2 py-2 text-right font-[620]">Medido</th>
                <th className="label-form px-3.5 py-2 text-right font-[620]">Con el cambio</th>
              </tr>
            </thead>
            <tbody className="rows">
              {rows.map(([k, a, b]) => (
                <tr key={k} className="border-t border-rule first:border-t-0">
                  <th scope="row" className="px-3.5 py-2.5 text-left font-[560]">
                    {k}
                  </th>
                  <td className="num px-2 py-2.5 text-right text-ink-2">{a}</td>
                  <td className="num px-3.5 py-2.5 text-right font-[700]">{b}</td>
                </tr>
              ))}
              <tr className="border-t border-rule">
                <th scope="row" className="px-3.5 py-2.5 text-left font-[560]">
                  Acople
                </th>
                <td className="px-2 py-2.5 text-right text-ink-2">{COUPLING_LABEL[couplingState(base.ea / base.ees)]}</td>
                <td className="px-3.5 py-2.5 text-right font-[700]">{COUPLING_LABEL[couplingState(p.vac)]}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-bad">Con ese llenado el modelo no tiene solución. Subí el volumen telediastólico.</p>
        )}

        <p className="text-xs text-ink-3">
          Modelo fisiológico simplificado (Sunagawa 1983): VS = (VTD − V0) / (1 + Ea/Ees) y presión telesistólica = Ea ×
          VS. Mantiene V0 fijo, mueve un parámetro por vez y no conoce reflejos ni frecuencia cardíaca. Muestra la
          dirección del cambio; no predice lo que va a hacer este paciente.
        </p>
      </div>
    </Sheet>
  )
}
