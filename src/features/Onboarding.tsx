import { HardDrive, ShieldCheck, Stethoscope } from 'lucide-react'
import { useNavigate } from 'react-router'
import { setSetting, useSettings } from '@/data/settings.ts'
import { Tex } from '@/tex/Tex.tsx'
import { Sheet } from '@/ui/Sheet.tsx'
import { EXAMPLES } from './measure/examples.ts'

const POINTS = [
  {
    icon: Stethoscope,
    title: 'Seis datos, una lectura',
    text: 'Presión del monitor, volumen sistólico, FEVI y dos tiempos del Doppler. Te digo qué fenotipo es y qué piezas mover.',
  },
  {
    icon: HardDrive,
    title: 'Funciona sin red',
    text: 'Todo queda en este dispositivo. Si creás una cuenta, además se sincroniza entre tus equipos.',
  },
  {
    icon: ShieldCheck,
    title: 'Sin datos del paciente',
    text: 'Usá la cama o un alias. Nunca nombre, documento ni historia clínica.',
  },
] as const

/** First run: what the app does, what it keeps, and whose decision it is. */
export function Onboarding() {
  const { onboarded } = useSettings()
  const navigate = useNavigate()
  const done = (): void => setSetting('onboarded', true)

  return (
    <Sheet
      open={!onboarded}
      onOpenChange={(o) => {
        if (!o) done()
      }}
      title="Hola, soy Tex"
      description="Te acompaño a medir el acoplamiento ventrículo-arterial al pie de la cama."
      dismissible={false}
      center
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row-reverse">
          <button type="button" className="btn btn-action flex-1" onClick={done}>
            Entendido, empezar
          </button>
          <button
            type="button"
            className="btn btn-line flex-1"
            onClick={() => {
              done()
              void navigate(`/?ejemplo=${EXAMPLES[0]?.id ?? 'caso1'}`)
            }}
          >
            Ver un caso de ejemplo
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex justify-center pt-1">
          <Tex pose="hola" width={148} idle decorative={false} />
        </div>
        <ul className="flex flex-col gap-4">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <Icon className="mt-0.5 size-5 shrink-0 text-ink-2" strokeWidth={2} />
              <div>
                <p className="font-[650]">{title}</p>
                <p className="text-sm text-ink-2">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="rounded-[var(--radius-md)] bg-surface-2 px-3.5 py-3 text-sm text-ink-2">
          <strong className="font-[680] text-ink">Apoya la decisión, no la toma.</strong> Es un marco fisiológico con
          límites conocidos y sin ensayos que prueben mejores resultados al guiar la terapia con él. No reemplaza el
          juicio clínico ni indica dosis.
        </p>
      </div>
    </Sheet>
  )
}
