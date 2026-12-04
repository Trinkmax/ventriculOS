import { useEffect, useMemo, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { CouplingScale } from '@/charts/CouplingScale.tsx'
import { PhenotypeMap } from '@/charts/PhenotypeMap.tsx'
import { PvPlot, type PvState } from '@/charts/PvPlot.tsx'
import { cite, doiUrl, evidenceByGroup, SINGLE_BEAT_COHORTS, type EvidenceId } from '@/engine/evidence.ts'
import { REFERENCE } from '@/engine/phenotype.ts'
import { computeVac, ENGINE_VERSION } from '@/engine/vac.ts'
import { useDocumentTitle } from '@/lib/hooks.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { TexSays } from '@/tex/Tex.tsx'
import { TimingFigure } from './TimingFigure.tsx'

const SECTIONS = [
  { id: 'idea', label: 'El motor y la carga' },
  { id: 'objetivo', label: 'Qué número buscar' },
  { id: 'medir', label: 'Cómo se mide' },
  { id: 'fenotipos', label: 'Fenotipos y palancas' },
  { id: 'limites', label: 'Cuándo desconfiar' },
  { id: 'referencias', label: 'Referencias' },
] as const

/** An adult at rest with ordinary values, only to draw the plane. */
const EXAMPLE = { sbp: 118, dbp: 72, sv: 72, ef: 62, pet: 70, tet: 360 }

function Source({ ids }: { ids: readonly EvidenceId[] }) {
  return (
    <a href="#referencias" className="narrow text-xs whitespace-nowrap text-ink-3 underline decoration-rule-strong underline-offset-2 hover:text-ink">
      {cite(ids)}
    </a>
  )
}

/** "1.30 ± 0.30" → the figure and its spread; a median has no spread. */
function Figure({ text, strong = false }: { text: string; strong?: boolean }) {
  const [value, spread] = text.split(' ± ')
  return (
    <>
      <span className={strong ? 'font-[650]' : undefined}>{value}</span>
      {spread && <span className="block text-xs text-ink-3">± {spread}</span>}
    </>
  )
}

/**
 * Healthy adults measured with the single-beat method. A table where there is
 * room for one; on a phone each cohort keeps its name on its own line and the
 * three figures stay in columns, so they still read down the page.
 */
function CohortTable() {
  const caption = 'Ea, Ees y su cociente en personas sin enfermedad cardiovascular, medidos con el método de latido único'
  return (
    <>
      <div className="sheet hidden overflow-hidden text-base sm:block">
        <table className="w-full border-collapse">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-rule text-left">
              <th scope="col" className="label-form px-3.5 py-2 font-[600]">
                Cohorte
              </th>
              <th scope="col" className="label-form px-2 py-2 text-right font-[600]">
                Ea
              </th>
              <th scope="col" className="label-form px-2 py-2 text-right font-[600]">
                Ees
              </th>
              <th scope="col" className="label-form py-2 pr-3.5 pl-2 text-right font-[600]">
                Ea/Ees
              </th>
            </tr>
          </thead>
          <tbody>
            {SINGLE_BEAT_COHORTS.map((c) => (
              <tr key={c.ref} className="border-b border-rule last:border-b-0">
                <th scope="row" className="px-3.5 py-2.5 text-left font-[560]">
                  {c.cohort}
                  <span className="narrow block text-xs font-[450] text-ink-3">
                    n = {c.n} · {c.stat} · {cite([c.ref])}
                  </span>
                </th>
                <td className="num px-2 py-2.5 text-right whitespace-nowrap">{c.ea}</td>
                <td className="num px-2 py-2.5 text-right whitespace-nowrap">{c.ees}</td>
                <td className="num py-2.5 pr-3.5 pl-2 text-right font-[650] whitespace-nowrap">{c.ratio}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sheet text-base sm:hidden" role="group" aria-label={caption}>
        <div className="label-form grid grid-cols-3 gap-2 border-b border-rule px-3.5 py-2" aria-hidden="true">
          <span>Ea</span>
          <span>Ees</span>
          <span>Ea/Ees</span>
        </div>
        <ul>
          {SINGLE_BEAT_COHORTS.map((c) => (
            <li key={c.ref} className="border-b border-rule px-3.5 py-3 last:border-b-0">
              <p className="leading-snug font-[560]">{c.cohort}</p>
              <p className="narrow text-xs text-ink-3">
                n = {c.n} · {c.stat} · {cite([c.ref])}
              </p>
              <dl className="num mt-2 grid grid-cols-3 gap-2 leading-tight">
                <div>
                  <dt className="sr-only">Ea</dt>
                  <dd>
                    <Figure text={c.ea} />
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Ees</dt>
                  <dd>
                    <Figure text={c.ees} />
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Ea/Ees</dt>
                  <dd>
                    <Figure text={c.ratio} strong />
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-20 pt-10 first:pt-0 lg:scroll-mt-8">
      <h2 id={`${id}-t`} className="text-xl lg:text-2xl">
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-4 text-[1.0625rem] leading-[1.6]">{children}</div>
    </section>
  )
}

const INPUTS: { label: string; name: string; how: ReactNode; refs: EvidenceId[] }[] = [
  {
    label: 'PAS · PAD',
    name: 'Presión sistólica y diastólica',
    how: (
      <>
        Las del momento del eco, no las de hace una hora. El método se validó con manguito y en terapia intensiva se
        usa la línea arterial: sirven las dos, pero siempre la misma fuente en el mismo paciente, porque entre la
        radial y la presión central puede haber unos 10 mmHg. La presión de fin de sístole se estima como 0.9 × PAS.
      </>
    ),
    refs: ['chen2001', 'guarracino2014'],
  },
  {
    label: 'VS',
    name: 'Volumen sistólico',
    how: (
      <>
        Diámetro del tracto de salida en paraesternal eje largo, con zoom, en mesosístole y de borde interno a borde
        interno. VTI con Doppler pulsado unos 5 mm por debajo de la válvula, desde apical de cinco cámaras. VS = π ×
        (diámetro / 2)² × VTI. El diámetro va al cuadrado y varía entre un 5 y un 8% de una medición a otra: es la
        mayor fuente de error.
      </>
    ),
    refs: ['mitchell2019', 'baumgartner2017'],
  },
  {
    label: 'FEVI',
    name: 'Fracción de eyección',
    how: (
      <>
        Método biplano de discos (Simpson). Si la ventana no da, el artículo de partida acepta la estimación visual,
        que no formó parte de la validación original.
      </>
    ),
    refs: ['lang2015', 'balan2026'],
  },
  {
    label: 'PET',
    name: 'Tiempo preeyectivo',
    how: (
      <>
        Sobre el Doppler pulsado del tracto de salida con ECG simultáneo: desde la onda R hasta que empieza el flujo.
        Con un barrido de 100 mm/s o más.
      </>
    ),
    refs: ['mitchell2019', 'ikonomidis2019'],
  },
  {
    label: 'TET',
    name: 'Tiempo sistólico total',
    how: (
      <>
        Desde la misma onda R hasta que termina el flujo. Incluye al PET: no es el tiempo eyectivo solo. En los
        ejemplos publicados, cargar solo el tiempo eyectivo sube el cociente entre un 15 y un 40% (cálculo de esta
        app).
      </>
    ),
    refs: ['balan2026', 'ikonomidis2019'],
  },
]

const PHENOTYPES: { name: string; pattern: string; what: string; move: string; refs: EvidenceId[] }[] = [
  {
    name: 'Vasoplejía',
    pattern: 'Ea bajo 2 · Ees sobre 2 · en shock',
    what: 'El motor anda; falta carga. La FEVI puede verse normal o alta.',
    move: 'Vasopresor hasta una PAM de 65 mmHg, no más allá: noradrenalina primero, vasopresina si la dosis escala. El marco original suma control de frecuencia cuando la taquicardia persiste; la guía de sepsis 2026 sugiere no usar β-bloqueantes como tratamiento del shock séptico, y la app sigue a la guía.',
    refs: ['pinsky2023', 'balan2026', 'ssc2026', 'stressL2023'],
  },
  {
    name: 'Mixto',
    pattern: 'Ea bajo 2 · Ees bajo 2 · en shock, o con cociente mayor de 1.36',
    what: 'Cayeron las dos. Si el cociente queda cerca de 1, engaña: mandan los valores absolutos. Si la Ees cayó más, el cociente supera 1.36: es el perfil más descripto en el shock séptico, y la matriz original no le da casillero.',
    move: 'Vasopresor para la presión y, si la hipoperfusión persiste con volumen y presión adecuados, inotrópico sumado al vasopresor, nunca en su lugar.',
    refs: ['balan2026', 'guinot2022', 'guarracino2014', 'ssc2026'],
  },
  {
    name: 'Falla de bomba',
    pattern: 'Ees bajo 2 · Ea sobre 2 · en shock, o con cociente mayor de 1.36',
    what: 'La carga le gana al motor. Aparece a menudo después de titular vasopresores.',
    move: 'No escalar el vasopresor solo, y bajarlo cuando la presión lo permita. Inotrópico o inodilatador si hay hipoperfusión, no de rutina. Vasodilatador solo con PAS mayor de 110 mmHg y sin hipoperfusión.',
    refs: ['pinsky2023', 'balan2026', 'esc2021'],
  },
  {
    name: 'Exceso de poscarga',
    pattern: 'Ees sobre 2 · cociente mayor de 1.36',
    what: 'El motor está bien y trabaja contra una carga excesiva. En un paciente en shock es el patrón de la precarga insuficiente.',
    move: 'En shock: probar la respuesta a volumen antes de escalar el vasopresor. Sin shock: bajar la Ea descendiendo vasopresores, con vasodilatador si la PAS supera 110 mmHg o, con taquicardia y sin vasopresor en curso, con control de frecuencia.',
    refs: ['pinsky2023', 'guinot2022', 'esc2021'],
  },
  {
    name: 'Acoplado',
    pattern: 'Cociente hasta 1.36 · sin shock, o en shock con las dos sobre 2',
    what: 'Por acople no hay nada que mover. Sin shock, la app no lee el corte de 2 por separado: con este método, los adultos sanos quedan por debajo.',
    move: 'Si aun así hay shock, la causa está en otro lado: precarga insuficiente, obstrucción o ventrículo derecho.',
    refs: ['balan2026', 'guarracino2014', 'holm2023'],
  },
]

const LIMITS: { title: string; text: string; refs: EvidenceId[] }[] = [
  {
    title: 'Sin beneficio clínico demostrado',
    text: 'El acoplamiento tiene una base fisiológica sólida y respaldo observacional. El único ensayo aleatorizado de reanimación guiada por acople es un piloto de 83 pacientes, sin diferencia significativa en la mortalidad. Es un marco para interpretar, complementario a la PAM, la FEVI y el gasto.',
    refs: ['zhou2022', 'guinot2022'],
  },
  {
    title: 'El cambio vale más que el número',
    text: 'El método se comparó con la medición invasiva en un solo estudio, y una validación independiente con catéter no encontró correlación. Sus propios impulsores hoy lo recomiendan para seguir cambios en un mismo paciente, no para comparar pacientes entre sí. Medí, cambiá una cosa y volvé a medir con la misma técnica y la misma fuente de presión.',
    refs: ['chen2001', 'yotti2014', 'guarracino2026'],
  },
  {
    title: 'Los cortes son convenciones',
    text: 'El corte de 2 mmHg/mL viene de una matriz propuesta por expertos, sin derivación publicada, y 1.36 es la media más un desvío estándar de adultos sanos medidos con catéter. Además, la Ea y la Ees dependen del tamaño corporal y el corte no está ajustado; el cociente no depende del tamaño.',
    refs: ['pinsky2023', 'chantler2008', 'chirinos2009'],
  },
  {
    title: 'Los tiempos pesan mucho',
    text: 'El cociente PET/TET entra elevado hasta la séptima potencia: una variación de 5 ms puede cambiar la Ees hasta un 9%. En los ejemplos publicados, medir los dos tiempos 30 ms antes (el inicio del QRS en lugar de la onda R) cambia Ea/Ees entre un 23 y un 75% (cálculo de esta app).',
    refs: ['ikonomidis2019', 'antohi2021'],
  },
  {
    title: 'La frecuencia cardíaca',
    text: 'La Ea sube con la frecuencia aunque la resistencia no cambie. Dos mediciones son comparables mientras la frecuencia varíe menos del 15%; si cambió más, parte de lo que ves en la Ea es frecuencia.',
    refs: ['guarracino2026', 'mongeGarcia2020'],
  },
  {
    title: 'Ritmo irregular',
    text: 'El método usa un latido, y los estudios que lo aplican excluyen la fibrilación auricular. Con ritmo irregular, promediá al menos cinco latidos o tomá el resultado como orientativo.',
    refs: ['baumgartner2017', 'blanco2020'],
  },
  {
    title: 'Valvulopatía u obstrucción del tracto de salida',
    text: 'Con estenosis aórtica u obstrucción subaórtica la presión arterial no es la que enfrenta el ventrículo; con insuficiencia aórtica o mitral, el volumen que sale por el tracto de salida no es todo el que el ventrículo mueve.',
    refs: ['blanco2020'],
  },
  {
    title: 'Conducción alterada o soporte mecánico',
    text: 'Los estudios excluyen los bloqueos de rama y los marcapasos. Con balón, ECMO o asistencia ventricular, la presión y el flujo ya no los genera solo el ventrículo, y no hay validación del método.',
    refs: ['huette2020', 'guinot2022'],
  },
  {
    title: 'Solo el lado izquierdo',
    text: 'Esta app mide el acople del ventrículo izquierdo con la circulación sistémica. No dice nada del ventrículo derecho ni de la precarga.',
    refs: ['balan2026'],
  },
]

export default function LearnScreen() {
  useDocumentTitle('Aprender')
  const { hash } = useLocation()

  // Arriving from "Fuentes" on a result lands on the references.
  useEffect(() => {
    if (!hash) return
    const el = document.getElementById(hash.slice(1))
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }))
  }, [hash])

  const example = useMemo<PvState | null>(() => {
    const out = computeVac(EXAMPLE)
    if (!out.ok) return null
    const r = out.result
    return { edv: r.edv, esv: r.esv, v0: r.v0, esp: r.esp, sbp: EXAMPLE.sbp, dbp: EXAMPLE.dbp, ea: r.ea, ees: r.ees }
  }, [])

  return (
    <Screen title="Aprender">
      <div className="page grid max-w-[70rem] gap-x-12 pt-4 lg:grid-cols-[minmax(0,42rem)_13rem] lg:pt-8 lg:pb-16">
        <article className="min-w-0">
          <h1 className="text-2xl lg:text-3xl">El acoplamiento, en diez minutos</h1>
          <p className="mt-2 text-md text-ink-2">
            Qué mide, cómo se obtiene al pie de la cama, cómo se lee y dónde deja de ser confiable. Cada afirmación
            lleva su fuente.
          </p>

          <nav aria-label="En esta página" className="mt-5 lg:hidden">
            <ul className="flex flex-wrap gap-1.5">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="chip">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-8">
            <Section id="idea" title="El motor y la carga">
              <p>
                La presión arterial media y la fracción de eyección describen el resultado. El acoplamiento describe
                cómo se llega a él: cuánta fuerza tiene el ventrículo y contra qué carga eyecta. Dos pacientes con la
                misma presión y el mismo gasto pueden necesitar tratamientos opuestos.{' '}
                <Source ids={['balan2026']} />
              </p>
              <dl className="sheet rows overflow-hidden text-base">
                <div className="px-4 py-3.5">
                  <dt className="flex items-center gap-2 font-[680]">
                    <span className="key key-ven" />
                    Ees, el motor
                  </dt>
                  <dd className="mt-1 text-ink-2">
                    Elastancia de fin de sístole: cuánta presión genera el ventrículo por cada mililitro. Es el índice
                    de contractilidad menos dependiente de la carga. <Source ids={['sunagawa1983', 'chen2001']} />
                  </dd>
                </div>
                <div className="px-4 py-3.5">
                  <dt className="flex items-center gap-2 font-[680]">
                    <span className="key key-art" />
                    Ea, la carga
                  </dt>
                  <dd className="mt-1 text-ink-2">
                    Elastancia arterial efectiva: presión de fin de sístole dividida por el volumen sistólico. Depende
                    sobre todo de la resistencia vascular y de la frecuencia cardíaca.{' '}
                    <Source ids={['kelly1992', 'mongeGarcia2020']} />
                  </dd>
                </div>
                <div className="px-4 py-3.5">
                  <dt className="flex items-center gap-2 font-[680]">
                    <span className="key" />
                    Ea/Ees, el acople
                  </dt>
                  <dd className="mt-1 text-ink-2">
                    Cuánta carga hay por unidad de motor. No reemplaza a la PAM, la FEVI ni el gasto: los pone en
                    contexto. <Source ids={['balan2026']} />
                  </dd>
                </div>
              </dl>
              {example && (
                <div className="sheet p-3.5">
                  <PvPlot state={example} />
                  <p className="mt-2 text-xs text-ink-3">
                    Ejemplo: adulto en reposo con {EXAMPLE.sbp}/{EXAMPLE.dbp} mmHg, VS {EXAMPLE.sv} mL y FEVI{' '}
                    {EXAMPLE.ef}%. Las dos rectas se cruzan al final de la sístole; el volumen sistólico es lo que queda
                    entre ese cruce y el volumen de fin de diástole.
                  </p>
                </div>
              )}
              <TexSays>
                Forzar un motor sin fuerza contra una pared, o acelerar uno sano en el aire: la presión puede ser la
                misma. La diferencia está en estas dos rectas.
              </TexSays>
            </Section>

            <Section id="objetivo" title="Qué número buscar">
              <div className="sheet px-4 pt-4 pb-3">
                <CouplingScale ratio={null} />
              </div>
              <ul className="flex flex-col gap-3">
                <li>
                  <strong className="num font-[700]">0.5</strong> es donde el modelo ubica la eficiencia máxima: más
                  trabajo por oxígeno consumido. Hacia ahí tiende un corazón sano.{' '}
                  <Source ids={['burkhoff1986', 'asanoi1989']} />
                </li>
                <li>
                  <strong className="num font-[700]">1</strong> es donde el trabajo sistólico es máximo. En el paciente
                  crítico es el objetivo práctico: sostener el flujo aunque cueste eficiencia.{' '}
                  <Source ids={['burkhoff1986', 'balan2026']} />
                </li>
                <li>
                  Por encima de <strong className="num font-[700]">1.36</strong> se habla de desacople: la carga supera
                  lo que el ventrículo puede vencer. <Source ids={['guarracino2014']} />
                </li>
              </ul>
              <p>
                Ninguno de los tres es un filo. En corazones aislados, el trabajo y la eficiencia se mantienen sobre el
                90% de su máximo con cocientes de 0.3 a 1.3, y en personas sanas el cociente va de 0.6 a 1.2.{' '}
                <Source ids={['deTombe1993', 'mongeGarcia2020']} />
              </p>
              <h3 className="mt-2 text-lg">Los valores de referencia dependen de cómo se mida</h3>
              <p>
                Los más citados son Ea {REFERENCE.ea.mean} ± {REFERENCE.ea.sd} y Ees {REFERENCE.ees.mean} ±{' '}
                {REFERENCE.ees.sd.toFixed(1)} mmHg/mL, con un cociente de {REFERENCE.ratio.mean.toFixed(1)} ±{' '}
                {REFERENCE.ratio.sd}. Se midieron con catéter. Con el método de latido único que usa esta app, las
                personas sin enfermedad cardiovascular dan valores más bajos, y distintos de una cohorte a otra:{' '}
                <Source ids={['chantler2008']} />
              </p>
              <CohortTable />
              <p>
                Por eso un valor por debajo de 2 mmHg/mL, solo, no alcanza para hablar de contractilidad baja: la app lo
                lee junto con la presión y la perfusión, y fuera del shock no propone mover nada.{' '}
                <Source ids={['lam2007', 'chirinos2009', 'holm2023']} />
              </p>
              <p>
                El cociente solo tampoco alcanza. Cuando caen las dos elastancias a la vez, como en la miocardiopatía
                séptica con vasoplejía, el cociente puede parecer normal. Por eso la app muestra siempre los tres
                números. <Source ids={['balan2026', 'guarracino2014']} />
              </p>
              <p className="text-base text-ink-2">
                En el resultado vas a ver también el <strong className="font-[650] text-ink">trabajo útil</strong>: la
                fracción de la energía mecánica del latido que sale como trabajo sistólico, 1 / (1 + ½ × Ea/Ees). Baja a
                medida que el cociente sube: 80% con 0.5, 67% con 1 y 60% con 1.36. <Source ids={['asanoi1989']} />
              </p>
            </Section>

            <Section id="medir" title="Cómo se mide">
              <p>
                Todo sale de un eco focalizado y del monitor: seis datos, unos minutos. El método es el de latido único
                de Chen, comparado con la medición invasiva en un estudio de 43 pacientes.{' '}
                <Source ids={['chen2001', 'balan2026']} />
              </p>
              <ol className="sheet rows overflow-hidden text-base">
                {INPUTS.map((f) => (
                  <li key={f.label} className="px-4 py-3.5 sm:grid sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-x-3">
                    <span className="label-form pt-0.5 max-sm:hidden">{f.label}</span>
                    <span>
                      <span className="block font-[650]">
                        <span className="label-form mr-2 sm:hidden">{f.label}</span>
                        {f.name}
                      </span>
                      <span className="mt-0.5 block text-ink-2">{f.how}</span>
                      <span className="mt-1 block">
                        <Source ids={f.refs} />
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="sheet p-3.5">
                <TimingFigure />
              </div>
              <p>
                Los dos tiempos entran como cociente (PET/TET) elevado hasta la séptima potencia, así que un error chico
                pesa mucho: una variación de 5 ms puede cambiar la Ees hasta un 9%. Medilos sobre el mismo latido y
                siempre desde el mismo punto del ECG. El artículo de partida usa la onda R; otros trabajos describen el
                inicio del QRS, y el original de Chen no se pudo consultar. Lo que no admite el método es mezclarlos: en
                los ejemplos publicados, correr los dos tiempos 30 ms cambia Ea/Ees entre un 23 y un 75% (cálculo de esta
                app). <Source ids={['ikonomidis2019', 'antohi2021', 'balan2026']} />
              </p>
              <p>
                El volumen sistólico, en cambio, se cancela en el cociente: un VS mal medido mueve la Ea y la Ees en la
                misma proporción, pero no Ea/Ees. <Source ids={['antohi2021']} />
              </p>
              <p className="text-base text-ink-2">
                ¿No tenés el volumen sistólico calculado? En <Link to="/" className="font-[620] text-ink underline">Medir</Link>,
                al llegar a VS, Tex te ofrece calcularlo con el diámetro del tracto de salida y el VTI.
              </p>
            </Section>

            <Section id="fenotipos" title="Fenotipos y palancas">
              <p>
                La app cruza las dos elastancias contra un corte de 2 mmHg/mL y mira el cociente: es la matriz que
                proponen Guarracino y Pinsky. Es una propuesta de expertos y el corte no tiene una derivación publicada,
                así que la app la aplica completa solo cuando hay shock: PAM menor de 65 mmHg o hipoperfusión. Fuera
                del shock marca una sola cosa, el desacople: un cociente mayor de 1.36. Los nombres de los perfiles son
                de esta app; la literatura no tiene una nomenclatura única.{' '}
                <Source ids={['pinsky2023', 'balan2026', 'guinot2022']} />
              </p>
              <div className="sheet p-3.5">
                <PhenotypeMap points={[]} />
              </div>
              <ul className="flex flex-col gap-3 text-base">
                {PHENOTYPES.map((p) => (
                  <li key={p.name} className="sheet px-4 py-3.5">
                    <h3 className="text-md font-[680]">{p.name}</h3>
                    <p className="narrow mt-0.5 text-sm text-ink-2">{p.pattern}</p>
                    <p className="mt-2">{p.what}</p>
                    <p className="mt-1.5">
                      <span className="font-[650]">Qué mover: </span>
                      {p.move}
                    </p>
                    <p className="mt-1.5">
                      <Source ids={p.refs} />
                    </p>
                  </li>
                ))}
              </ul>
              <p>
                Los fluidos no entran en la matriz. Ningún valor del cociente predice quién responde a volumen: los
                estudios dieron resultados opuestos. Lo que sí se repite es el cambio: en quien responde, el volumen baja
                la Ea y el cociente; en quien no, los sube. Por eso la app siempre pide una prueba dinámica.{' '}
                <Source ids={['huette2020', 'zhou2026', 'ssc2026']} />
              </p>
              <p className="text-base text-ink-2">
                La app da direcciones, nunca dosis, y ajusta la lectura a lo que le cuentes: qué soporte está en curso,
                la frecuencia cardíaca y si hay hipoperfusión. Donde la matriz y una guía de práctica clínica no
                coinciden, sigue a la guía y lo dice.
              </p>
            </Section>

            <Section id="limites" title="Cuándo desconfiar">
              <ul className="sheet rows overflow-hidden text-base">
                {LIMITS.map((l) => (
                  <li key={l.title} className="px-4 py-3.5">
                    <h3 className="font-[680]">{l.title}</h3>
                    <p className="mt-0.5 text-ink-2">{l.text}</p>
                    <p className="mt-1">
                      <Source ids={l.refs} />
                    </p>
                  </li>
                ))}
              </ul>
            </Section>

            <Section id="referencias" title="Referencias">
              <p className="text-base text-ink-2">
                El motor de cálculo ({ENGINE_VERSION}) reproduce cuatro ejemplos publicados: los tres de Balan 2026 y
                el del sitio de la calculadora iElastance. Cada regla de la lectura apunta a una de estas fuentes.
              </p>
              <p className="text-base text-ink-2">
                Dos aclaraciones. El texto completo de Chen 2001 no se pudo leer para esta versión: la regresión y los
                coeficientes están tomados de tres reproducciones publicadas que coinciden entre sí. Y las guías
                cambian: antes de apoyarte en una recomendación, confirmá que siga vigente.
              </p>
              {evidenceByGroup().map((g) => (
                <div key={g.id}>
                  <h3 className="text-md font-[680]">{g.label}</h3>
                  <ol className="mt-3 flex flex-col gap-4 text-base">
                    {g.items.map((e) => (
                      <li key={e.id} id={`ref-${e.id}`}>
                        <p>{e.citation}</p>
                        <p className="mt-0.5 text-sm text-ink-2">Respalda: {e.backs}</p>
                        {e.doi && (
                          <a
                            href={doiUrl(e.doi)}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="num mt-0.5 inline-flex items-center gap-1 text-sm font-[620] break-all underline"
                          >
                            doi:{e.doi}
                            <ArrowUpRight className="size-3.5 shrink-0" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </Section>
          </div>
        </article>

        <nav aria-label="En esta página" className="hidden lg:block">
          <div className="sticky top-8">
            <p className="label-form mb-2">En esta página</p>
            <ul className="flex flex-col border-l border-rule">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="-ml-px block border-l border-transparent py-1.5 pl-3 text-sm text-ink-2 transition-colors duration-150 hover:border-ink hover:text-ink"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
    </Screen>
  )
}
