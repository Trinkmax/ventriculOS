/**
 * Every rule, range and sentence of clinical guidance in the app points at one
 * of these sources. Nothing clinical is stated without an entry here.
 *
 * Each "backs" line says what the source supports, in the words of the source,
 * and no more. Where a source could only be read through its abstract or a
 * secondary quotation, the claim attributed to it is limited to that.
 */

export type EvidenceGroup = 'metodo' | 'referencia' | 'clinica' | 'guias' | 'medicion'

export const EVIDENCE_GROUPS: readonly { id: EvidenceGroup; label: string }[] = [
  { id: 'metodo', label: 'El método y su validación' },
  { id: 'referencia', label: 'Valores de referencia y energética' },
  { id: 'clinica', label: 'Perfiles y respuesta al tratamiento' },
  { id: 'guias', label: 'Guías de práctica clínica' },
  { id: 'medicion', label: 'Técnica de medición' },
]

export interface Evidence {
  id: string
  group: EvidenceGroup
  /** Short form shown inline: "Chen 2001". */
  short: string
  citation: string
  doi?: string
  /** What this source backs inside the app. */
  backs: string
}

const E = <T extends Record<string, Omit<Evidence, 'id'>>>(o: T): { [K in keyof T]: Evidence } => {
  const out = {} as { [K in keyof T]: Evidence }
  for (const k of Object.keys(o) as (keyof T)[]) out[k] = { id: k as string, ...o[k] }
  return out
}

export const EVIDENCE = E({
  // ── The method ───────────────────────────────────────────────────────────
  balan2026: {
    group: 'metodo',
    short: 'Balan 2026',
    citation:
      'Balan C, Saadi MP, Leon MA, Cameli M, Soliman Aboumarie H. Why and How to Measure Left Ventriculo-Arterial Coupling in Rapidly Altered Hemodynamic States. Hearts. 2026;7(1):10.',
    doi: '10.3390/hearts7010010',
    backs:
      'El artículo de partida de esta app: las ecuaciones tal como las usa el motor de cálculo, los tres casos de prueba y la lectura por perfiles con un objetivo de Ea/Ees cercano a 1. Los autores lo presentan como un marco fisiológico para interpretar, no como una intervención validada.',
  },
  chen2001: {
    group: 'metodo',
    short: 'Chen 2001',
    citation:
      'Chen CH, Fetics B, Nevo E, et al. Noninvasive single-beat determination of left ventricular end-systolic elastance in humans. J Am Coll Cardiol. 2001;38(7):2028-2034.',
    doi: '10.1016/S0735-1097(01)01651-5',
    backs:
      'Método de latido único para estimar la Ees con presión de manguito, volumen sistólico, FEVI y tiempos sistólicos. Comparado con la medición invasiva en 43 pacientes (r = 0.91). En otros 7 pacientes, las mediciones repetidas a lo largo de dos meses variaron un 20%.',
  },
  kelly1992: {
    group: 'metodo',
    short: 'Kelly 1992',
    citation:
      'Kelly RP, Ting CT, Yang TM, et al. Effective arterial elastance as index of arterial vascular load in humans. Circulation. 1992;86(2):513-521.',
    doi: '10.1161/01.CIR.86.2.513',
    backs:
      'Ea = presión de fin de sístole / volumen sistólico como medida de la carga arterial, validada contra la impedancia aórtica en 10 personas. La presión de fin de sístole se aproxima con 0.9 × presión sistólica.',
  },
  sunagawa1983: {
    group: 'metodo',
    short: 'Sunagawa 1983',
    citation:
      'Sunagawa K, Maughan WL, Burkhoff D, Sagawa K. Left ventricular interaction with arterial load studied in isolated canine ventricle. Am J Physiol. 1983;245(5):H773-H780.',
    doi: '10.1152/ajpheart.1983.245.5.H773',
    backs:
      'Marco presión-volumen: el volumen sistólico surge del cruce entre la recta de la Ees y la de la Ea. Es la base del simulador.',
  },
  ikonomidis2019: {
    group: 'metodo',
    short: 'Consenso ESC 2019',
    citation:
      'Ikonomidis I, Aboyans V, Blacher J, et al. The role of ventricular-arterial coupling in cardiac disease and heart failure: assessment, clinical implications and therapeutic interventions. Eur J Heart Fail. 2019;21(4):402-424.',
    doi: '10.1002/ejhf.1436',
    backs:
      'Consenso europeo que reproduce la fórmula de latido único y sus coeficientes (con una corrección publicada en 2022). Advierte que el método tuvo poca validación fuera del estudio original y que errores pequeños en los tiempos cambian mucho la Ees.',
  },
  antohi2021: {
    group: 'metodo',
    short: 'Antohi 2021',
    citation:
      'Antohi EL, Chioncel O, Mihaileanu S. Overcoming the limits of ejection fraction and ventricular-arterial coupling in heart failure. Front Cardiovasc Med. 2021;8:750965.',
    doi: '10.3389/fcvm.2021.750965',
    backs:
      'Con este método el cociente Ea/Ees depende solo de la FEVI, de PET/TET y de la relación entre diastólica y sistólica: el volumen sistólico no lo cambia. Una variación de 5 ms en el tiempo de contracción isovolumétrica puede cambiar la Ees calculada hasta un 9%.',
  },
  yotti2014: {
    group: 'metodo',
    short: 'Yotti 2014',
    citation:
      'Yotti R, Bermejo J, Benito Y, et al. Validation of noninvasive indices of global systolic function in patients with normal and abnormal loading conditions. Circ Cardiovasc Imaging. 2014;7(1):164-172.',
    doi: '10.1161/CIRCIMAGING.113.000722',
    backs:
      'Validación independiente con catéter en 27 pacientes: la Ees de latido único no se correlacionó con la invasiva. Es la razón para no comparar valores absolutos entre pacientes.',
  },
  guarracino2026: {
    group: 'metodo',
    short: 'Guarracino 2026',
    citation:
      'Guarracino F, Elbers P, Slama M, Pinsky MR. Clinical relevance of ventriculo-arterial coupling and how to assess it at the bedside. Ann Intensive Care. 2026;16:100170.',
    doi: '10.1016/j.aicoj.2026.100170',
    backs:
      'La Ees de latido único es más confiable para seguir cambios en un mismo paciente que para comparar valores absolutos o pacientes entre sí. La Ea depende de la frecuencia cardíaca: es comparable mientras la frecuencia varíe menos del 15%.',
  },

  // ── Reference values and energetics ──────────────────────────────────────
  chantler2008: {
    group: 'referencia',
    short: 'Chantler 2008',
    citation:
      'Chantler PD, Lakatta EG, Najjar SS. Arterial-ventricular coupling: mechanistic insights into cardiovascular performance at rest and during exercise. J Appl Physiol. 2008;105(4):1342-1351.',
    doi: '10.1152/japplphysiol.90600.2008',
    backs:
      'Valores de adultos sanos en reposo medidos de forma invasiva: Ea 2.2 ± 0.8 y Ees 2.3 ± 1.0 mmHg/mL, cociente 1.0 ± 0.36. Rango de 0.6 a 1.2 como interacción óptima en reposo.',
  },
  lam2007: {
    group: 'referencia',
    short: 'Lam 2007',
    citation:
      'Lam CSP, Roger VL, Rodeheffer RJ, et al. Cardiac structure and ventricular-vascular function in persons with heart failure and preserved ejection fraction from Olmsted County, Minnesota. Circulation. 2007;115(15):1982-1990.',
    doi: '10.1161/CIRCULATIONAHA.106.659763',
    backs:
      'Controles sin enfermedad cardiovascular medidos con latido único (n = 617): Ea 1.30 ± 0.30, Ees 1.99 ± 0.59 mmHg/mL, cociente 0.68 ± 0.13.',
  },
  chirinos2009: {
    group: 'referencia',
    short: 'Chirinos 2009',
    citation:
      'Chirinos JA, Rietzschel ER, De Buyzere ML, et al. Arterial load and ventricular-arterial coupling: physiologic relations with body size and effect of obesity. Hypertension. 2009;54(3):558-566.',
    doi: '10.1161/HYPERTENSIONAHA.109.131870',
    backs:
      'Adultos sanos de mediana edad medidos con latido único (n = 612): Ea 1.43, Ees 1.73 mmHg/mL, cociente 0.82 (medianas). La Ea y la Ees dependen del tamaño corporal; el cociente no.',
  },
  holm2023: {
    group: 'referencia',
    short: 'Holm 2023',
    citation:
      'Holm H, Magnusson M, Jujic A, et al. Ventricular-arterial coupling (VAC) in a population-based cohort of middle-aged individuals: the STANISLAS cohort. Atherosclerosis. 2023;374:11-20.',
    doi: '10.1016/j.atherosclerosis.2023.04.010',
    backs:
      'Cohorte poblacional medida con latido único (n = 1333): Ea 1.52 ± 0.40, Ees 1.48 ± 0.45 mmHg/mL, cociente 1.06 ± 0.20.',
  },
  burkhoff1986: {
    group: 'referencia',
    short: 'Burkhoff 1986',
    citation:
      'Burkhoff D, Sagawa K. Ventricular efficiency predicted by an analytical model. Am J Physiol. 1986;250(6):R1021-R1027.',
    doi: '10.1152/ajpregu.1986.250.6.R1021',
    backs:
      'Modelo analítico: el trabajo sistólico es máximo cuando Ea = Ees, y la eficiencia (trabajo por oxígeno consumido) es máxima con una poscarga menor que esa.',
  },
  asanoi1989: {
    group: 'referencia',
    short: 'Asanoi 1989',
    citation:
      'Asanoi H, Sasayama S, Kameyama T. Ventriculoarterial coupling in normal and failing heart in humans. Circ Res. 1989;65(2):483-493.',
    doi: '10.1161/01.RES.65.2.483',
    backs:
      'En personas: con una Ees cercana al doble de la Ea la eficiencia mecánica es máxima; con Ees igual a Ea lo es el trabajo sistólico. Define la fracción de trabajo útil como trabajo sistólico sobre área presión-volumen.',
  },
  deTombe1993: {
    group: 'referencia',
    short: 'De Tombe 1993',
    citation:
      'De Tombe PP, Jones S, Burkhoff D, Hunter WC, Kass DA. Ventricular stroke work and efficiency both remain nearly optimal despite altered vascular loading. Am J Physiol. 1993;264(6):H1817-H1824.',
    doi: '10.1152/ajpheart.1993.264.6.H1817',
    backs:
      'En corazones aislados el óptimo es ancho: trabajo sistólico y eficiencia se mantienen sobre el 90% de su máximo con cocientes de 0.3 a 1.3.',
  },
  mongeGarcia2020: {
    group: 'referencia',
    short: 'Monge García 2020',
    citation: 'Monge García MI, Santos A. Understanding ventriculo-arterial coupling. Ann Transl Med. 2020;8(12):795.',
    doi: '10.21037/atm.2020.04.10',
    backs:
      'Revisión: eficiencia óptima cerca de 0.5 y trabajo sistólico máximo en 1; rango habitual en sanos de 0.6 a 1.2; la Ea depende de la resistencia y de la frecuencia cardíaca; con Ees baja, bajar la Ea mejora mucho el acople.',
  },

  // ── Profiles and response to treatment ───────────────────────────────────
  guarracino2013: {
    group: 'clinica',
    short: 'Guarracino 2013',
    citation:
      'Guarracino F, Baldassarri R, Pinsky MR. Ventriculo-arterial decoupling in acutely altered hemodynamic states. Crit Care. 2013;17(2):213.',
    doi: '10.1186/cc12522',
    backs:
      'Revisión que ordena el desacople por mecanismo: por caída de la Ees (falla cardíaca aguda) o por aumento de la Ea (hipertensión aguda), y propone tratar cada uno por su lado.',
  },
  guarracino2014: {
    group: 'clinica',
    short: 'Guarracino 2014',
    citation:
      'Guarracino F, Ferro B, Morelli A, Bertini P, Baldassarri R, Pinsky MR. Ventriculoarterial decoupling in human septic shock. Crit Care. 2014;18(2):R80.',
    doi: '10.1186/cc13842',
    backs:
      'Define el desacople como Ea/Ees mayor de 1.36 y lo encuentra en 21 de 25 pacientes con shock séptico, con Ea y Ees bajas a la vez. La Ees no se correlacionó con la FEVI. Advierte que entre la presión radial y la central puede haber unos 10 mmHg de diferencia.',
  },
  guarracino2019: {
    group: 'clinica',
    short: 'Guarracino 2019',
    citation:
      'Guarracino F, Bertini P, Pinsky MR. Cardiovascular determinants of resuscitation from sepsis and septic shock. Crit Care. 2019;23(1):118.',
    doi: '10.1186/s13054-019-2414-9',
    backs:
      'En 55 pacientes sépticos: los fluidos bajaron la Ea y acercaron el cociente a lo normal; la noradrenalina subió la presión y la Ea y, en promedio, empeoró el cociente; la dobutamina subió la Ees. Propone limitar la noradrenalina a restaurar la presión y descenderla al estabilizar.',
  },
  pinsky2023: {
    group: 'clinica',
    short: 'Pinsky 2023',
    citation:
      'Pinsky MR, Guarracino F. Pathophysiological implications of ventriculoarterial coupling in septic shock. Intensive Care Med Exp. 2023;11(1):87.',
    doi: '10.1186/s40635-023-00573-9',
    backs:
      'Matriz de tratamiento según la Ea y la Ees (con corte en 2 mmHg/mL) y su cociente, modificada de la propuesta BEAT. Es una propuesta de expertos: el corte no tiene una derivación publicada.',
  },
  guinot2022: {
    group: 'clinica',
    short: 'Guinot 2022',
    citation:
      'Guinot PG, Andrei S, Longrois D. Ventriculo-arterial coupling: from physiological concept to clinical application in peri-operative care and ICUs. Eur J Anaesthesiol Intensive Care. 2022;1(2):e004.',
    doi: '10.1097/EA9.0000000000000004',
    backs:
      'Perfil de Ea y Ees en cada síndrome (vasoplejía, sepsis, shock cardiogénico, hipovolemia) y opciones de tratamiento para cada combinación, incluida la de ambas bajas. Afirma que ningún estudio demostró todavía un beneficio clínico de los algoritmos basados en acople.',
  },
  zhou2022: {
    group: 'clinica',
    short: 'Zhou 2022',
    citation:
      'Zhou X, Zhang Y, Pan J, et al. Optimizing left ventricular-arterial coupling during the initial resuscitation in septic shock: a pilot prospective randomized study. BMC Anesthesiol. 2022;22(1):31.',
    doi: '10.1186/s12871-021-01553-w',
    backs:
      'El único ensayo aleatorizado de reanimación guiada por acople: piloto, de un centro, con 83 pacientes. Mortalidad a 28 días de 33% contra 50%, sin significación estadística (p = 0.061).',
  },
  zhou2021: {
    group: 'clinica',
    short: 'Zhou 2021',
    citation:
      'Zhou X, Pan J, Wang Y, Wang H, Xu Z, Zhuo W. Left ventricular-arterial coupling as a predictor of stroke volume response to norepinephrine in septic shock: a prospective cohort study. BMC Anesthesiol. 2021;21(1):56.',
    doi: '10.1186/s12871-021-01276-y',
    backs:
      'En 34 pacientes con shock séptico, un cociente basal mayor de 1.11 predijo el aumento del volumen sistólico con noradrenalina; con un cociente menor, la noradrenalina sumó poscarga sin ganar flujo.',
  },
  huette2020: {
    group: 'clinica',
    short: 'Huette 2020',
    citation:
      'Huette P, Abou-Arab O, Longrois D, Guinot PG. Fluid expansion improve ventriculo-arterial coupling in preload-dependent patients: a prospective observational study. BMC Anesthesiol. 2020;20(1):171.',
    doi: '10.1186/s12871-020-01087-7',
    backs:
      'En 30 pacientes posoperatorios sin vasoactivos, quienes respondieron a volumen tenían el cociente más alto. Con la expansión, la Ea bajó en quienes respondieron y subió en quienes no. Entre dos mediciones, el cambio mínimo que se pudo distinguir en la Ees fue del 11%.',
  },
  zhou2026: {
    group: 'clinica',
    short: 'Zhou 2026',
    citation:
      'Zhou X, Fang H, Pan T, et al. Hemodynamic effects of volume expansion on left ventricular-arterial interactions in circulatory shock: a prospective observational study. Front Cardiovasc Med. 2026;13:1726410.',
    doi: '10.3389/fcvm.2026.1726410',
    backs:
      'En 58 pacientes en shock, el cociente basal predijo mal la respuesta a volumen (área bajo la curva de 0.69). El volumen bajó la Ea y el cociente en quienes respondieron y los subió en quienes no.',
  },
  morelli2013: {
    group: 'clinica',
    short: 'Morelli 2013',
    citation:
      'Morelli A, Ertmer C, Westphal M, et al. Effect of heart rate control with esmolol on hemodynamic and clinical outcomes in patients with septic shock: a randomized clinical trial. JAMA. 2013;310(16):1683-1691.',
    doi: '10.1001/jama.2013.278477',
    backs:
      'Ensayo de un solo centro: control de frecuencia con esmolol en shock séptico con taquicardia persistente, con menor mortalidad. Los ensayos multicéntricos posteriores no lo reprodujeron.',
  },
  morelli2016: {
    group: 'clinica',
    short: 'Morelli 2016',
    citation:
      'Morelli A, Singer M, Ranieri VM, et al. Heart rate reduction with esmolol is associated with improved arterial elastance in patients with septic shock: a prospective observational study. Intensive Care Med. 2016;42(10):1528-1534.',
    doi: '10.1007/s00134-016-4351-2',
    backs:
      'Con esmolol la Ea (medida como presión media sobre volumen sistólico) bajó en 45 pacientes con shock séptico. No se midió la Ees.',
  },
  stressL2023: {
    group: 'clinica',
    short: 'STRESS-L 2023',
    citation:
      'Whitehouse T, Hossain A, Perkins GD, et al. Landiolol and organ failure in patients with septic shock: the STRESS-L randomized clinical trial. JAMA. 2023;330(17):1641-1652.',
    doi: '10.1001/jama.2023.20134',
    backs:
      'Landiolol en shock séptico con taquicardia: detenido antes de tiempo por falta de beneficio y posible daño, con mortalidad a 28 días de 37% contra 25%.',
  },
  landiSep2024: {
    group: 'clinica',
    short: 'Landi-SEP 2024',
    citation:
      'Rehberg S, Frank S, Černý V, et al. Landiolol for heart rate control in patients with septic shock and persistent tachycardia. A multicenter randomized clinical trial (Landi-SEP). Intensive Care Med. 2024;50(10):1622-1634.',
    doi: '10.1007/s00134-024-07587-1',
    backs:
      'Ensayo multicéntrico: el landiolol controló la frecuencia sin reducir los vasopresores ni mejorar la sobrevida.',
  },

  // ── Guidelines ───────────────────────────────────────────────────────────
  ssc2026: {
    group: 'guias',
    short: 'SSC 2026',
    citation:
      'Prescott HC, Antonelli M, Alhazzani W, et al. Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2026. Intensive Care Med. 2026;52(5):863-936.',
    doi: '10.1007/s00134-026-08361-1',
    backs:
      'En shock séptico: PAM inicial de 65 mmHg (60 a 65 en mayores de 65 años); noradrenalina de primera línea y vasopresina si la dosis escala; medidas dinámicas para guiar los fluidos; inotrópico sumado al vasopresor, no en su lugar, ante disfunción cardíaca con hipoperfusión persistente; y sugerencia de no usar levosimendán ni β-bloqueantes como tratamiento.',
  },
  esc2021: {
    group: 'guias',
    short: 'ESC 2021',
    citation:
      'McDonagh TA, Metra M, Adamo M, et al. 2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure. Eur Heart J. 2021;42(36):3599-3726.',
    doi: '10.1093/eurheartj/ehab368',
    backs:
      'En insuficiencia cardíaca aguda: vasodilatador intravenoso solo con PAS mayor de 110 mmHg; inotrópico reservado para PAS menor de 90 mmHg con hipoperfusión que no responde al tratamiento inicial, no de rutina; noradrenalina como vasopresor preferido en el shock cardiogénico. La ESC publicó una guía nueva en 2026: sus tablas de fármacos no se pudieron leer para esta versión.',
  },

  // ── Measuring technique ──────────────────────────────────────────────────
  mitchell2019: {
    group: 'medicion',
    short: 'ASE 2019',
    citation:
      'Mitchell C, Rahko PS, Blauwet LA, et al. Guidelines for performing a comprehensive transthoracic echocardiographic examination in adults: recommendations from the American Society of Echocardiography. J Am Soc Echocardiogr. 2019;32(1):1-64.',
    doi: '10.1016/j.echo.2018.06.004',
    backs:
      'Diámetro del tracto de salida en paraesternal eje largo con zoom, de borde interno a borde interno, en mesosístole; Doppler pulsado unos 5 mm por debajo de la válvula aórtica; tiempos medidos con un barrido de 100 mm/s o más.',
  },
  baumgartner2017: {
    group: 'medicion',
    short: 'EACVI/ASE 2017',
    citation:
      'Baumgartner H, Hung J, Bermejo J, et al. Recommendations on the echocardiographic assessment of aortic valve stenosis: a focused update from the EACVI and the ASE. J Am Soc Echocardiogr. 2017;30(4):372-392.',
    doi: '10.1016/j.echo.2017.02.009',
    backs:
      'El diámetro del tracto de salida varía entre un 5 y un 8% de una medición a otra y, al ir al cuadrado, es la mayor fuente de error. Promediar tres latidos en ritmo sinusal y al menos cinco en ritmo irregular.',
  },
  lang2015: {
    group: 'medicion',
    short: 'ASE/EACVI 2015',
    citation:
      'Lang RM, Badano LP, Mor-Avi V, et al. Recommendations for cardiac chamber quantification by echocardiography in adults: an update from the ASE and the EACVI. J Am Soc Echocardiogr. 2015;28(1):1-39.',
    doi: '10.1016/j.echo.2014.10.003',
    backs: 'FEVI por el método biplano de discos (Simpson modificado). Rango normal: 52 a 72% en varones y 54 a 74% en mujeres.',
  },
  blanco2020: {
    group: 'medicion',
    short: 'Blanco 2020',
    citation:
      'Blanco P. Rationale for using the velocity-time integral and the minute distance for assessing the stroke volume and cardiac output in point-of-care settings. Ultrasound J. 2020;12(1):21.',
    doi: '10.1186/s13089-020-00170-x',
    backs:
      'Volumen sistólico = área del tracto de salida × VTI. El VTI deja de ser confiable con insuficiencia aórtica moderada o grave y con obstrucción subaórtica.',
  },
  patel2021: {
    group: 'medicion',
    short: 'WASE 2021',
    citation:
      'Patel HN, Miyoshi T, Addetia K, et al. Normal values of cardiac output and stroke volume according to measurement technique, age, sex, and ethnicity: results of the World Alliance of Societies of Echocardiography study. J Am Soc Echocardiogr. 2021;34(10):1077-1085.',
    doi: '10.1016/j.echo.2021.05.012',
    backs:
      'Valores en 1450 adultos sanos: diámetro del tracto de salida 20.8 ± 2.1 mm, VTI 20.2 ± 3.6 cm y volumen sistólico por Doppler 68.7 ± 17.0 mL.',
  },
})

export type EvidenceId = keyof typeof EVIDENCE

export const evidenceList = (): Evidence[] => Object.values(EVIDENCE)

export const evidenceByGroup = (): { id: EvidenceGroup; label: string; items: Evidence[] }[] =>
  EVIDENCE_GROUPS.map((g) => ({ ...g, items: evidenceList().filter((e) => e.group === g.id) }))

export const cite = (ids: readonly EvidenceId[]): string => ids.map((id) => EVIDENCE[id].short).join(' · ')

export const doiUrl = (doi: string): string => `https://doi.org/${doi}`

/**
 * Healthy-population values measured with the same single-beat method the app
 * uses. They run lower than the invasive reference values, and differ from one
 * cohort to the next: the reason absolute cut-offs deserve caution.
 */
export const SINGLE_BEAT_COHORTS: readonly {
  ref: EvidenceId
  cohort: string
  n: number
  /** How the three figures are summarised in the source. */
  stat: string
  ea: string
  ees: string
  ratio: string
}[] = [
  { ref: 'lam2007', cohort: 'Olmsted County', n: 617, stat: 'media ± DE', ea: '1.30 ± 0.30', ees: '1.99 ± 0.59', ratio: '0.68 ± 0.13' },
  { ref: 'chirinos2009', cohort: 'Asklepios', n: 612, stat: 'mediana', ea: '1.43', ees: '1.73', ratio: '0.82' },
  { ref: 'holm2023', cohort: 'STANISLAS', n: 1333, stat: 'media ± DE', ea: '1.52 ± 0.40', ees: '1.48 ± 0.45', ratio: '1.06 ± 0.20' },
]
