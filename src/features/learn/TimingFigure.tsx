/**
 * Where the two systolic times are read: both start at the R wave of the ECG;
 * the pre-ejection time ends where aortic flow starts, the total time where it
 * ends. A schematic, not a recording.
 */
export function TimingFigure() {
  const R = 94
  const ON = 128
  const OFF = 252
  return (
    <figure className="m-0">
      <svg
        viewBox="0 0 340 196"
        role="img"
        aria-label="Esquema: ECG arriba y Doppler del tracto de salida abajo. El tiempo preeyectivo va de la onda R al inicio del flujo aórtico; el tiempo sistólico total, de la onda R al final del flujo."
        className="mx-auto block w-full max-w-[30rem]"
      >
        {/* Guides from each landmark. */}
        {[R, ON, OFF].map((x) => (
          <line key={x} x1={x} x2={x} y1={x === R ? 12 : 60} y2={176} stroke="var(--rule-strong)" strokeWidth="1" />
        ))}

        {/* ECG. */}
        <text x="8" y="30" className="narrow fill-ink-3 text-[10px] font-[620] uppercase">
          ECG
        </text>
        <path
          d={`M8,50 H44 q8,-10 16,0 H84 l4,5 l${R - 88},-43 l6,49 l4,-11 H176 q22,-24 44,0 H332`}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <text x={R + 6} y="16" className="fill-ink text-[11px] font-[700]">
          R
        </text>

        {/* The two intervals, measured from the same R wave. */}
        <g stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round">
          <path d={`M${R},82 H${ON} M${R},78 V86 M${ON},78 V86`} />
          <path d={`M${R},104 H${OFF} M${R},100 V108 M${OFF},100 V108`} />
        </g>
        <text x={(R + ON) / 2} y="75" textAnchor="middle" className="fill-ink text-[11px] font-[700]">
          PET
        </text>
        <text x={(R + OFF) / 2} y="97" textAnchor="middle" className="fill-ink text-[11px] font-[700]">
          TET
        </text>

        {/* Doppler envelope of the outflow tract. */}
        <text x="8" y="134" className="narrow fill-ink-3 text-[10px] font-[620] uppercase">
          Doppler TSVI
        </text>
        <line x1="8" x2="332" y1="120" y2="120" stroke="var(--field)" strokeWidth="1" />
        <path
          d={`M${ON},120 C${ON + 12},164 ${ON + 40},178 ${ON + 60},174 C${ON + 88},168 ${OFF - 12},142 ${OFF},120 Z`}
          fill="var(--surface-3)"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        <text x={ON} y="190" textAnchor="middle" className="narrow fill-ink-2 text-[10px]">
          empieza el flujo
        </text>
        <text x={OFF} y="190" textAnchor="middle" className="narrow fill-ink-2 text-[10px]">
          termina el flujo
        </text>
      </svg>
      <figcaption className="mt-2 text-xs text-ink-3">
        Esquema. Los dos tiempos se miden desde la misma onda R, sobre el Doppler del tracto de salida con ECG.
      </figcaption>
    </figure>
  )
}
