/**
 * Estimación de combustible y emisiones. Funciones puras: el resultado
 * depende solo de sus argumentos y no modifican estado externo.
 */

/**
 * Litros de combustible de un recorrido.
 * @param {number} km                Distancia recorrida.
 * @param {number} segundosDetenido  Tiempo con el motor encendido y la unidad detenida.
 * @param {{consumoLporKm:number, consumoRalentiLporH:number}} factores
 */
export const litrosEstimados = (km, segundosDetenido, { consumoLporKm, consumoRalentiLporH }) =>
  km * consumoLporKm + (segundosDetenido / 3600) * consumoRalentiLporH;

/**
 * Kilogramos de CO₂ por la combustión de un volumen de diésel.
 * @param {number} litros
 * @param {{factorKgCO2porL:number}} factores
 */
export const kgCO2Estimados = (litros, { factorKgCO2porL }) => litros * factorKgCO2porL;

/**
 * Factores de emisión directos (RUT-7), derivados del consumo y del factor
 * de CO₂ del diésel:
 *   factor_km      = L/km × kg CO₂/L      → kg de CO₂ por km recorrido
 *   factor_ralentí = (L/h ÷ 60) × kg CO₂/L → kg de CO₂ por minuto detenido
 * @param {{consumoLporKm:number, consumoRalentiLporH:number, factorKgCO2porL:number}} factores
 * @returns {{kgCO2porKm:number, kgCO2porMinDetenido:number}}
 */
export const factoresEmision = ({ consumoLporKm, consumoRalentiLporH, factorKgCO2porL }) => ({
  kgCO2porKm: consumoLporKm * factorKgCO2porL,
  kgCO2porMinDetenido: (consumoRalentiLporH / 60) * factorKgCO2porL,
});

/**
 * Emisiones = km recorridos × factor_km + minutos detenido × factor_ralentí (RUT-7).
 * Da lo mismo que `kgCO2Estimados(litrosEstimados(...))`, escrito como pide el issue.
 * @param {number} km
 * @param {number} minutosDetenido
 * @param {{kgCO2porKm:number, kgCO2porMinDetenido:number}} fe  Resultado de `factoresEmision`.
 * @returns {number} kg de CO₂.
 */
export const kgCO2PorRecorrido = (km, minutosDetenido, { kgCO2porKm, kgCO2porMinDetenido }) =>
  km * kgCO2porKm + minutosDetenido * kgCO2porMinDetenido;

/** Suma de una propiedad numérica sobre una lista. */
export const sumar = (lista, valor) => lista.reduce((total, x) => total + valor(x), 0);
