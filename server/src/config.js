/**
 * Parámetros del servidor. Cada valor puede sobrescribirse con una variable
 * de entorno del mismo nombre en mayúsculas (por ejemplo, CAPACIDAD=100000).
 */

function num(nombre, porDefecto) {
  const valor = Number(process.env[nombre]);
  return process.env[nombre] !== undefined && Number.isFinite(valor) ? valor : porDefecto;
}

export const config = {
  puerto: num('PUERTO', 3000),

  /** Capacidad del buffer: C ≥ λ·T = 1 000 tramas/s × 10 s. */
  capacidad: num('CAPACIDAD', 10000),

  /** Periodo del consumidor (ms). Forma parte de la latencia (RNF-04 < 200 ms). */
  intervaloConsumoMs: num('CONSUMO_MS', 100),

  /** Periodo de emisión de métricas y posición de la flota (ms). */
  intervaloMetricasMs: num('INTERVALO_MS', 1000),

  /** Periodo de evaluación de rutas (ms). */
  intervaloEvaluacionMs: num('EVALUACION_MS', 5000),

  /** Unidades que puede seguir el servidor (tamaño de los arreglos de la flota). */
  maxUnidades: num('MAX_UNIDADES', 1000),

  /** Distancia a la que se considera que una unidad llegó a un nodo (m). */
  umbralLlegadaM: num('UMBRAL_LLEGADA_M', 20),

  /** Rangos de validación de tramas (RNF-06). */
  validacion: {
    latMin: -90, latMax: 90,
    lngMin: -180, lngMax: 180,
    // El límite urbano es 40–50 km/h; solo se descartan valores imposibles.
    velocidadMax: 120,
  },

  /**
   * Factores para estimar combustible y emisiones (RNF-10, RUT-7).
   * Fuentes y cálculos en docs/emisiones.md. Si el Consorcio entrega datos
   * propios de consumo, reemplazar consumoLporKm y consumoRalentiLporH.
   * Factores directos que resultan (emisiones.js → factoresEmision):
   *   factor_km ≈ 1,31 kg CO₂/km · factor_ralentí ≈ 0,165 kg CO₂/min
   */
  factores: {
    /** Bus urbano diésel: 4,86 millas/galón (NREL, 2022) → 0,484 L/km. */
    consumoLporKm: num('CONSUMO_L_KM', 0.484),
    /** Bus urbano diésel en ralentí: 0,97 gal/h (Argonne/DOE) → 3,67 L/h. */
    consumoRalentiLporH: num('RALENTI_L_H', 3.67),
    /** Diésel: 10,21 kg CO₂/galón (EPA, 2024) → 2,697 kg CO₂/L. */
    factorKgCO2porL: num('FACTOR_CO2', 2.697),
    velocidadReferenciaKmh: num('VEL_REFERENCIA', 25),
  },

  /**
   * Detección de tramos congestionados (RUT-5).
   * índice de congestión = tiempo real promedio / tiempo sin tráfico (OSRM).
   */
  congestion: {
    /** Un tramo está congestionado si tarda al menos este múltiplo de su tiempo sin tráfico. */
    umbralIndice: num('UMBRAL_CONGESTION', 1.5),
    /** Pasadas mínimas para evaluar un tramo; con menos, el promedio no es confiable. */
    pasadasMinimas: num('PASADAS_MINIMAS', 3),
  },

  /**
   * Rutas alternativas de menor emisión (RUT-8).
   */
  alternativas: {
    /** Detención fija al llegar a la parada (min). El simulador espera 5-12 s. */
    minutosEnParada: num('MINUTOS_EN_PARADA', 0.15),
    /** Pausa entre peticiones a OSRM (ms); el servidor público admite pocas por segundo. */
    pausaMs: num('PAUSA_OSRM_MS', 1100),
    /**
     * Largo del desvío alrededor de un tramo congestionado: desde la parada
     * anterior hasta esta cantidad de paradas después del inicio del tramo.
     * 2 = se omiten como máximo 2 paradas.
     */
    paradasDespues: num('PARADAS_DESVIO', 2),
    /** Metros dentro de zonas congestionadas que un desvío debe evitar para aceptarse. */
    congestionEvitadaMinimaM: num('CONGESTION_EVITADA_M', 100),
  },
};
