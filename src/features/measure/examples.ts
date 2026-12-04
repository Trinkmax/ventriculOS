import type { ClinicalContext } from '@/data/types.ts'
import type { CoreText } from '@/engine/fields.ts'

export interface Example {
  id: string
  label: string
  note: string
  text: CoreText
  /** Only what the paper states about the case: nothing is assumed beyond it. */
  context: Partial<ClinicalContext>
}

/**
 * The three worked cases of Balan et al., Hearts 2026;7:10, Figure 2. They are
 * also the engine's regression tests, so what loads here is exactly what the
 * paper prints. Case 2 uses the stroke volume its published results require
 * (46 mL; the figure's wheel reads 66).
 *
 * The context is the paper's own description: case 1 is on escalating doses of
 * norepinephrine; case 3 is cardiogenic shock in which "further vasopressor
 * escalation" is the alternative discussed, so a vasopressor is running and
 * hypoperfusion is part of the diagnosis. Case 2 is described only as sepsis
 * with both elastances reduced.
 */
export const EXAMPLES: readonly Example[] = [
  {
    id: 'caso1',
    label: 'Vasoplejía',
    note: 'Shock séptico con FEVI mayor de 60% y noradrenalina en ascenso.',
    text: { sbp: '75', dbp: '30', sv: '41', ef: '60', pet: '42', tet: '327' },
    context: { vasopressor: true },
  },
  {
    id: 'caso2',
    label: 'Miocardiopatía séptica',
    note: 'Miocardiopatía séptica con vasoplejía: Ea y Ees bajas a la vez.',
    text: { sbp: '75', dbp: '58', sv: '46', ef: '44', pet: '71', tet: '342' },
    context: {},
  },
  {
    id: 'caso3',
    label: 'Cardiogénico',
    note: 'Shock cardiogénico con predominio de poscarga, con vasopresor en curso.',
    text: { sbp: '100', dbp: '40', sv: '32.5', ef: '29', pet: '63', tet: '350' },
    context: { vasopressor: true, hypoperfusion: true },
  },
]
