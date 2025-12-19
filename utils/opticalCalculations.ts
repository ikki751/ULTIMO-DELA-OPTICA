

/**
 * optica.ts -> opticalCalculations.ts
 * Módulo TypeScript con funciones puras y validaciones para software de ópticas.
 * Incluye: SE, transposición, vertex conversion, prism (Prentice), combinaciones de lentes,
 * lensmaker (delgada), espesor aproximado, curva base recomendada (heurística),
 * conversión Snellen/Decimal/logMAR, J0/J45 (vector), descentrado/montaje, PD near, validaciones.
 *
 * Unidades:
 * - Potencias: dioptrías (D)
 * - Distancias: mm para entradas típicas (convertidas internamente a metros si se necesita)
 * - Ángulos: grados (0..180)
 */

import { InventoryProduct } from '../types';

export type SimplePrescription = {
  sphere: number;    // D
  cylinder: number;  // D (negativo o positivo según convención)
  axis?: number;     // grados 0..180 (opcional si cylinder = 0)
};

export type LensMaterial = {
  name: string;
  index: number; // índice refractivo (ej. 1.498, 1.56, 1.6, 1.67, 1.74)
  minPower?: number; // opcional límites recomendados
  maxPower?: number;
};

/* --------------------------- Helpers --------------------------- */
function round(x: number, decimals = 2) {
  const m = Math.pow(10, decimals);
  return Math.round(x * m) / m;
}

function clampAxis(a: number): number {
  if (!isFinite(a)) return 0;
  let v = ((a % 180) + 180) % 180;
  // mantener 0..180
  return round(v, 1);
}

/* --------------------------- Constantes (por defecto) --------------------------- */
export const DEFAULTS = {
  SPH_MIN: -20.0,
  SPH_MAX: 12.0,
  CYL_MIN_NEG: -8.0, 
  CYL_MAX_POS: 8.0,  
  AXIS_MIN: 0,
  AXIS_MAX: 180,
  VERTEX_DEFAULT_MM: 12,
};

export const MATERIAL_LIMITS: LensMaterial[] = [
  { name: "CR-39", index: 1.498, minPower: -6, maxPower: 6 },
  { name: "1.56", index: 1.56, minPower: -8, maxPower: 8 },
  { name: "1.6", index: 1.6, minPower: -10, maxPower: 10 },
  { name: "1.67", index: 1.67, minPower: -12, maxPower: 12 },
  { name: "1.74", index: 1.74, minPower: -15, maxPower: 15 },
];

/* --------------------------- Cálculos imprescindibles --------------------------- */
/** Equivalente esférico (SE) */
export function sphericalEquivalent(p: SimplePrescription): number {
  return round(p.sphere + p.cylinder / 2, 2);
}

/** Transposición entre cilindro negativo y positivo */
export function transpose(p: SimplePrescription): SimplePrescription {
  const newSphere = round(p.sphere + p.cylinder, 2);
  const newCyl = round(-p.cylinder, 2);
  const newAxis = p.axis === undefined ? undefined : clampAxis((p.axis ?? 0) + 90);
  return { sphere: newSphere, cylinder: newCyl, axis: newAxis };
}

/** Conversión por distancia de vértice
 * F2 = F1 / (1 - d * F1)
 * d en metros
 */
export function vertexConversion(F1: number, d_m: number): number {
  if (!isFinite(F1) || !isFinite(d_m)) return NaN;
  const denom = 1 - d_m * F1;
  if (Math.abs(denom) < 1e-6) return NaN; // singularidad
  return round(F1 / denom, 2);
}

/** Regla de Prentice (prisma por decentración)
 * P (Δ) = (decentración_mm / 10) * F (D)
 */
export function prenticePrism(powerD: number, decentration_mm: number): number {
  return round((decentration_mm / 10) * powerD, 2);
}

// FIX: Added missing calculateMeridianPowers function.
/**
 * Calculates the power of a lens at its two principal meridians.
 * @param sphere The spherical power of the lens.
 * @param cylinder The cylindrical power of the lens.
 * @param axis The axis of the cylinder.
 * @returns An object with the powers at the axis and perpendicular meridians.
 */
export function calculateMeridianPowers(sphere: number, cylinder: number, axis: number) {
  const powerAtAxis = round(sphere, 2);
  const powerAt90deg = round(sphere + cylinder, 2);
  const axisMeridian = clampAxis(axis);
  const perpendicularMeridian = clampAxis(axis + 90);
  return { powerAtAxis, powerAt90deg, axisMeridian, perpendicularMeridian };
}


/* --------------------------- Combinación de lentes --------------------------- */
/** Lentes delgadas en contacto aproximadas */
export function combineThinLenses(F1: number, F2: number): number {
  return round(F1 + F2, 2);
}

/** Lentes "gruesas" con separación t (m) e índice n */
export function combineThickLenses(F1: number, F2: number, t_m: number, n: number): number {
  return round(F1 + F2 - (t_m / n) * F1 * F2, 2);
}

/* --------------------------- Lensmaker (delgada) --------------------------- */
/** Lensmaker simple (delgada) en términos de radios R1, R2 en metros y índice n */
export function lensmakerThin(n: number, R1_m: number, R2_m: number): number {
  if (!R1_m || !R2_m) return NaN;
  return round((n - 1) * (1 / R1_m - 1 / R2_m), 2);
}

/* --------------------------- Espesor aproximado --------------------------- */
/** Cálculo aproximado de espesor de borde para una lente esférica
 * Fórmula aproximada para estimar espesor de borde (mm)
 * Uso educacional/heurístico
 */
export function estimatedEdgeThickness(
  diameter_mm: number,
  powerD: number,
  n: number,
  centerThickness_mm = 1.0
): number {
  // aproximación simplificada: espesor_edge ≈ centerThickness + (diam^2 * power) / (2000*(n-1))
  // proveniente de literatura práctica
  const edge = centerThickness_mm + (Math.pow(diameter_mm, 2) * powerD) / (2000 * (n - 1 || 1));
  return round(edge, 2);
}

/* --------------------------- Curva base recomendada (heurística) --------------------------- */
/**
 * Recomienda curva base (base curve) en dioptrías o en mm de radio según potencia y tamaño.
 * Esto es una heurística. Para producción usar tablas del fabricante.
 */
export function recommendBaseCurve(powerD: number): number {
  // Heurística simple para recomendar la curva base de la cara anterior del lente
  // basado en el equivalente esférico
  // Regla de Vogel (aproximada)
  if (powerD >= 0) {
    return round(powerD + 6.0, 2);
  } else {
    return round((powerD / 2) + 6.0, 2);
  }
}

/* --------------------------- Snellen, Decimal, logMAR --------------------------- */
export function snellenToDecimal(numerator: number, denominator: number): number {
  if (!denominator || !numerator) return NaN;
  return round(numerator / denominator, 3);
}

export function decimalToSnellen(decimal: number, numerator = 20): { numerator: number, denominator: number } {
  if (!decimal || decimal <= 0) return { numerator, denominator: Infinity };
  return { numerator, denominator: Math.round(numerator / decimal) };
}

export function snellenToLogMAR(numerator: number, denominator: number): number {
  if (!denominator || !numerator) return NaN;
  return round(Math.log10(denominator / numerator), 3);
}

export function logMARToSnellen(logmar: number, numerator = 20): { numerator: number, denominator: number } {
  const denom = Math.round(numerator * Math.pow(10, logmar));
  return { numerator, denominator: denom };
}

/* --------------------------- Conversión esfero-cilíndrico -> Vector (J0, J45) --------------------------- */
/** Convierte una receta (esfera, cilindro, eje) a componentes Jackson cross-cylinder J0, J45
 * Fórmulas:
 * M = S + C/2
 * J0 = (-C/2) * cos(2A)
 * J45 = (-C/2) * sin(2A)
 */
export function sphereCylToM_J0_J45(p: SimplePrescription) {
  const S = p.sphere;
  const C = p.cylinder;
  const A = (p.axis ?? 0) * (Math.PI / 180);
  const M = round(S + C / 2, 3);
  const J0 = round((-C / 2) * Math.cos(2 * A), 3);
  const J45 = round((-C / 2) * Math.sin(2 * A), 3);
  return { M, J0, J45 };
}

/** Y la inversa: de M, J0, J45 a S, C, A (aproximado)
 * C = -2 * sqrt(J0^2 + J45^2)
 * A = 0.5 * atan2(J45, J0)
 * S = M - C/2
 */
export function M_J0_J45ToSphereCyl(M: number, J0: number, J45: number) {
  const C = -2 * Math.sqrt(J0 * J0 + J45 * J45);
  const A_rad = 0.5 * Math.atan2(J45, J0);
  let A_deg = (A_rad * 180) / Math.PI;
  if (A_deg < 0) A_deg += 180;
  const S = round(M - C / 2, 3);
  return { sphere: round(S, 3), cylinder: round(C, 3), axis: round(A_deg, 1) };
}

/* --------------------------- Montaje / Descentrado --------------------------- */
/**
 * Calcula el descentrado total y por ojo.
 * Decentrado (por ojo) = (PD Armazón - PD Paciente) / 2
 * @param framePD_mm Distancia entre centros geométricos de los aros del armazón (A + DBL).
 * @param patientPD_mm Distancia interpupilar del paciente.
 */
export function calculateDecentration(
  framePD_mm: number,
  patientPD_mm: number
): { decenteringPerEye: number, totalDecentering: number } {
  const totalDecentering = framePD_mm - patientPD_mm;
  const decenteringPerEye = totalDecentering / 2;
  return { 
    decenteringPerEye: round(decenteringPerEye, 2), 
    totalDecentering: round(totalDecentering, 2)
  };
}

// Fix: Add missing calculateCrossCylinder function.
/**
 * Combines two prescriptions using vector addition (Jackson cross cylinder).
 * Useful for combining a trial lens prescription with an existing one.
 */
export function calculateCrossCylinder(
  sph1: number, cyl1: number, axis1: number,
  sph2: number, cyl2: number, axis2: number
): { sph: string; cyl: string; axis: string } | null {
    if ([sph1, cyl1, axis1, sph2, cyl2, axis2].some(v => isNaN(v))) {
        return null;
    }

    // Convert both prescriptions to M, J0, J45 vector components
    const v1 = sphereCylToM_J0_J45({ sphere: sph1, cylinder: cyl1, axis: axis1 });
    const v2 = sphereCylToM_J0_J45({ sphere: sph2, cylinder: cyl2, axis: axis2 });
    
    // Add the components
    const M_total = v1.M + v2.M;
    const J0_total = v1.J0 + v2.J0;
    const J45_total = v1.J45 + v2.J45;
    
    // Convert back to sphere-cylinder form
    const result = M_J0_J45ToSphereCyl(M_total, J0_total, J45_total);
    
    return {
        sph: result.sphere.toFixed(2),
        cyl: result.cylinder.toFixed(2),
        axis: result.axis.toFixed(0)
    };
}


/** Calcula PD_near usando inset por defecto (mm por ojo) */
export function calculatePDNear(pd_distance_total_mm: number, inset_per_eye_mm = 3): number {
  return round(pd_distance_total_mm - 2 * inset_per_eye_mm, 2);
}

/* ---------------------------
  FUNCTIONS FROM PREVIOUS VERSION TO MAINTAIN APP COMPATIBILITY
 --------------------------- */

/**
 * Checks if a number is within a given range and respects a specific step.
 * Handles floating point inaccuracies.
 */
export const isValidNumber = (value: number, min: number, max: number, step: number): boolean => {
    if (isNaN(value)) return false; 
    if (value === 0 && min <= 0 && max >= 0) return true;
    const precision = 1000;
    const val = Math.round(value * precision);
    const s = Math.round(step * precision);
    const minVal = Math.round(min * precision);
    const maxVal = Math.round(max * precision);
  
    if (val < minVal || val > maxVal) return false;
  
    return Math.abs(val % s) < 1e-9 || Math.abs(val % s - s) < 1e-9;
};

export const validateAllPrescriptionValues = (
    formData: any,
    patientAge: number | null,
    includeRightEye: boolean,
    includeLeftEye: boolean
): { errors: string[], warnings: string[] } => {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    if (!includeRightEye && !includeLeftEye) {
        errors.push("Debe seleccionar al menos un ojo para la receta.");
        return { errors, warnings };
    }

    const { lejosOD, lejosOI, add, pdLejos, pdCerca, alturaOD, alturaOI, prismaOD, prismaOI, prismaBaseOD, prismaBaseOI } = formData;

    const parseField = (value: string) => value === '' ? NaN : parseFloat(value);

    const sphRE = parseField(lejosOD.sph);
    const cylRE = parseField(lejosOD.cyl);
    const axisRE = parseInt(lejosOD.axis, 10);
    const sphLE = parseField(lejosOI.sph);
    const cylLE = parseField(lejosOI.cyl);
    const axisLE = parseInt(lejosOI.axis, 10);
    const addNum = parseField(add);
    const pdLejosNum = parseField(pdLejos);
    const pdCercaNum = parseField(pdCerca);
    const alturaODNum = parseField(alturaOD);
    const alturaOINum = parseField(alturaOI);
    const prismaODNum = parseField(prismaOD);
    const prismaOINum = parseField(prismaOI);

    const checkEye = (eye: 'OD' | 'OI', sph: number, cyl: number, axis: number, altura: number, prisma: number, prismaBase: string) => {
        if (isNaN(sph)) errors.push(`${eye}: Esfera es obligatoria.`);
        else if (!isValidNumber(sph, DEFAULTS.SPH_MIN, DEFAULTS.SPH_MAX, 0.25)) errors.push(`${eye} Esfera: valor ${sph.toFixed(2)} inválido. Rango: ${DEFAULTS.SPH_MIN} a ${DEFAULTS.SPH_MAX}, pasos de 0.25.`);
        
        // If cylinder has a value, validate it. If it's empty (NaN), it's fine.
        if (!isNaN(cyl)) {
             if (!isValidNumber(cyl, DEFAULTS.CYL_MIN_NEG, DEFAULTS.CYL_MAX_POS, 0.25)) errors.push(`${eye} Cilindro: valor ${cyl.toFixed(2)} inválido. Rango: ${DEFAULTS.CYL_MIN_NEG} a ${DEFAULTS.CYL_MAX_POS}, pasos de 0.25.`);
             if (cyl !== 0 && isNaN(axis)) errors.push(`${eye}: Eje es obligatorio si el cilindro no es cero.`);
        }
        
        if (!isNaN(axis)) {
            if (!Number.isInteger(axis) || axis < DEFAULTS.AXIS_MIN || axis > DEFAULTS.AXIS_MAX) errors.push(`${eye} Eje: valor ${axis} inválido. Rango: ${DEFAULTS.AXIS_MIN}° a ${DEFAULTS.AXIS_MAX}°, solo enteros.`);
        }
        
        if (!isNaN(altura)) {
             if (!isValidNumber(altura, 10, 35, 0.5)) warnings.push(`${eye} Altura: valor ${altura} es inusual. Rango típico: 10 a 35.`);
        }

        if (!isNaN(prisma)) {
            if (!isValidNumber(prisma, 0, 10, 0.25)) errors.push(`${eye} Prisma: valor ${prisma} inválido. Rango: 0 a 10.`);
            if (!prismaBase) errors.push(`${eye}: Base del prisma es obligatoria si hay prisma.`);
        }
    };
    
    if (includeRightEye) checkEye('OD', sphRE, cylRE, axisRE, alturaODNum, prismaODNum, prismaBaseOD);
    if (includeLeftEye) checkEye('OI', sphLE, cylLE, axisLE, alturaOINum, prismaOINum, prismaBaseOI);
    
    if (!isNaN(addNum)) {
        if (addNum !== 0 && !isValidNumber(addNum, 0.75, 4.00, 0.25)) errors.push(`Adición: valor ${addNum} inválido. Rango: 0.75 a 4.00.`);
        if (addNum > 0 && patientAge && patientAge < 38) warnings.push(`Adición de ${addNum} es inusual para un paciente de ${patientAge} años.`);
    }

    if (!isNaN(pdLejosNum)) {
        if (!isValidNumber(pdLejosNum, 40, 80, 0.5)) warnings.push(`DP Lejos: valor ${pdLejosNum} es inusual. Rango típico: 40 a 80.`);
    }

    if (!isNaN(pdCercaNum)) {
        if (!isValidNumber(pdCercaNum, 38, 78, 0.5)) warnings.push(`DP Cerca: valor ${pdCercaNum} es inusual. Rango típico: 38 a 78.`);
    }

    // Anisometropia warning
    if (!isNaN(sphRE) && !isNaN(sphLE)) {
        if (Math.abs(sphRE - sphLE) > 2.0) warnings.push('Anisometropía esférica significativa (>2D). Considere lentes de alto índice o de contacto.');
    }
    if (!isNaN(cylRE) && !isNaN(cylLE)) {
        if (Math.abs(cylRE - cylLE) > 1.5) warnings.push('Anisometropía cilíndrica significativa (>1.5D).');
    }

    return { errors, warnings };
};

export const checkLensCompatibility = (
    product: InventoryProduct,
    prescriptionData: any
): { isCompatible: boolean; reason: string } => {
    if (!product.productionRange) {
        // If a lens doesn't have a production range defined, we assume it's compatible
        // as it's likely a generic lab lens with a very wide range.
        return { isCompatible: true, reason: '' };
    }

    const pFloat = (val: string) => (val || '').trim() === '' ? NaN : parseFloat(val);

    // Get prescription values. We check for NaN to see if a value is present.
    const sphRE = pFloat(prescriptionData.lejosOD.sph);
    const cylRE = Math.abs(pFloat(prescriptionData.lejosOD.cyl) || 0);
    const sphLE = pFloat(prescriptionData.lejosOI.sph);
    const cylLE = Math.abs(pFloat(prescriptionData.lejosOI.cyl) || 0);
    const add = pFloat(prescriptionData.add) || 0;

    const { sph: sphRange, cyl: cylRange, add: addRange } = product.productionRange;

    const check = (val: number, range: { min: number; max: number } | undefined, type: string, eye: string): string | null => {
        if (isNaN(val) || !range) return null; // Don't check if value or range is not present
        if (val < range.min || val > range.max) {
            return `La ${type} del ${eye} (${val.toFixed(2)}) está fuera del rango del lente (${range.min.toFixed(2)} a ${range.max.toFixed(2)}).`;
        }
        return null;
    };

    let reason = '';

    // Check right eye if it has a sphere value
    if (!isNaN(sphRE)) {
        reason = check(sphRE, sphRange, 'esfera', 'ojo derecho') || '';
        if (reason) return { isCompatible: false, reason };
        if (!isNaN(cylRE)) {
            reason = check(cylRE, cylRange, 'cilindro', 'ojo derecho') || '';
            if (reason) return { isCompatible: false, reason };
        }
    }

    // Check left eye if it has a sphere value
    if (!isNaN(sphLE)) {
        reason = check(sphLE, sphRange, 'esfera', 'ojo izquierdo') || '';
        if (reason) return { isCompatible: false, reason };
        if (!isNaN(cylLE)) {
            reason = check(cylLE, cylRange, 'cilindro', 'ojo izquierdo') || '';
            if (reason) return { isCompatible: false, reason };
        }
    }

    // Check ADD if it has a value > 0
    if (add > 0) {
        reason = check(add, addRange, 'adición', 'ambos ojos') || '';
        if (reason) return { isCompatible: false, reason };
    }

    return { isCompatible: true, reason: '' };
};
