---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface brief — ventriculOS app (whole SPA)

**Scope:** the whole installable app: Medir (entry + live result), Resultado, Simulador, Pacientes (list + serial chart), Aprender, Cuenta. **Mode:** Operate.

**Audience and job:** an intensivist standing at the bedside, phone in one hand, who has just measured with the echo machine and needs to know which lever to move. **Task:** type six values, read phenotype and levers, save the entry, come back later and see whether the move worked. **Content on hand:** the equations and three worked cases of Balan 2026, the Guarracino/Pinsky therapy matrix, seven Tex illustrations. **Constraints:** Spanish (voseo); one-hand use; works offline; never patient-identifying data; suggestions are directions, never doses; light by default (morning rounds under ward light) with a night variant for the dim unit.

**Decision round:** not attended — the owner delegated design in words ("te doy total libertad en el diseño"), so the assigned direction is built as dealt and the alternates are recorded here, not chosen by anyone.

## Direction contract

THESIS: The bedside chart, computed. A measurement is an entry on the patient's chart, and the chart answers back with the phenotype and the pieces to move. It refuses the category default (a stacked white-and-teal calculator form ending in a coloured result box) and its opposite (a black monitor with neon traces).

OWN-WORLD: The printed ICU flow sheet and anesthesia record. A form-green shell (rail on desktop, header and tab bar on phones) over cool paper-white work areas; black-green form ink for text; two pen inks carry data, arterial red for Ea and pressures and ballpoint blue for Ees, and their ratio and the patient's course are written in the form ink itself; highlighter amber for attention; one bright action green, the colour of Tex's cap, only on things you can press. (A violet for the ratio was measured and dropped: beside the blue it collapses under protanopia.) Archivo, its narrow width for form labels and column heads, tabular figures for every value. Fine printed grid only inside charts. Tex annotates in a stepped-corner speech bubble.

STORY: The physician reads six fields, types them with one thumb, and before the last digit lands sees what kind of circulation this is and which levers to move; the entry then joins the patient's chart, where the next measurement shows whether the move worked.

FIRST VIEWPORT: Phone 390x844: green header with patient context and sync state; six-field entry grid (PAS, PAD, VS, FEVI, PET, TET) with the active field ringed; a live result strip showing Ea, Ees and Ea/Ees as they resolve; the numeric keypad docked at thumb reach with the primary action; three-item tab bar. Desktop 1440x900: green rail left, entry form centre, live result right with phenotype, levers and the pressure-volume plot.

SIGNATURE: Serial measurements charted in anesthesia-record notation: systolic and diastolic carets joined by the pulse-pressure stem in arterial red, Ees in blue, Ea/Ees in ink over the target band, numbered intervention flags in the margin row. MOTION: state, not show. Values resolve in place in fixed tabular cells; a saved entry draws its stem once; Tex changes pose in two stepped frames.

FORM: ICU flow sheet / anesthesia record, position 4 of 7 on the grounded list; seed:14fd43b00f88e27c.
Raises, by donor: (warm consumer app) the saturated action colour appears only on things you can press, and the tab bar stays in thumb reach. (orienteering map) phenotype zones are a fixed colour language beneath and the patient's course rides above in one reserved ink, never editing the terrain. (ticket wallet) nothing disappears: a voided measurement stays on the chart, struck. (tabbed manual) the shell commits one hue at full strength instead of grey chrome. (catalog sleeve) on the result, one plot owns the field. (split-flap board) cells are fixed, only values change.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Grounded list (ordered by resonance)

1. Physiology-textbook pressure-volume plate (the brief's own picture; kept as a working chart, not as the world).
2. Pocket algorithm card (the BEAT figure the physicians sent).
3. Diagnostic nomogram (acid-base map): a point lands in a labelled zone.
4. ICU flow sheet / anesthesia record. **Assigned.**
5. ISO drug-class syringe labels.
6. Anatomical atlas plate (arterial red, venous blue).
7. Hospital wayfinding.

Rut kept out: the white-and-teal medical calculator; the dark bedside-monitor costume.

## Challenger verdicts

- Warm consumer app surface: competitive (product clarity). Kept: action-only accent, thumb-reach bar.
- Orienteering map and legend: competitive (product clarity, on the phenotype map). Kept: fixed terrain language, reserved course ink.
- Jet-age ticket wallet: declined. Kept: states stamp, nothing disappears.
- Manual with acetate leaves on tab boards: declined. Kept: one full-strength section hue; stepped, un-eased change (used for Tex only).
- Catalog sleeve with pulsar plot: declined. Kept: one plot owns the field.
- Split-flap concourse board: declined. Kept: fixed cells, values change in place.

## Memorable moment

The sixth value lands and the chart answers: the phenotype names itself and the levers turn.

## Adaptations recorded after the finish review

- Intervention flags are lettered (A, B, C), not numbered as the SIGNATURE line says: the measurements own the numerals (column heads, the list, the phenotype map), and a second numbered series in the same sheet would be read against the first.
- Desktop first viewport: the pressure-volume plot sits in the entry column, under the action row, instead of in the result column. At 1440 px the result column is 656 px wide and the levers are the answer; the plot stays beside the entry while the reading scrolls.
- Toggles are the form's option boxes (squared cell, box with a printed tick), not pills.
- Night variant: Tex's bubble turns to his own deep blue and keeps its pixel frame; in the light theme it stays white.
- The flow sheet is ruled in columns to its full width; the ones still empty carry their number and wait for the next measurements.

## Unresolved

- Conversational assistant (Tex + LLM): not built; needs the owner's decision and an API key.
- Sharing a unit's patients among colleagues: not built.
