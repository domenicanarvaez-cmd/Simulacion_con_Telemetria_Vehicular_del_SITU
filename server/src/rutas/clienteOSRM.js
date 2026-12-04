/**
 * Cliente del servicio `route` de OSRM (RUT-2).
 *
 * Obtiene el recorrido por las calles reales entre una secuencia de paradas.
 * Es el único módulo que conoce el formato de OSRM: recibe y devuelve
 * coordenadas como { lat, lng }, igual que el resto del proyecto, y hace aquí
 * la conversión al orden [lng, lat] que exige OSRM.
 *
 * Referencia de la API: docs/osrm.md
 */

/** Servidor público de demostración (uso limitado, ver docs/osrm.md). */
const URL_POR_DEFECTO = 'https://router.project-osrm.org';

export class ClienteOSRM {
  /**
   * @param {object}   [opciones]
   * @param {string}   [opciones.urlBase]    Dirección del servidor OSRM.
   * @param {string}   [opciones.perfil]     Perfil de vehículo de OSRM.
   * @param {number}   [opciones.timeoutMs]  Tiempo máximo de espera por petición.
   * @param {Function} [opciones.fetchFn]    Función de red; se reemplaza en las pruebas.
   */
  constructor({ urlBase = URL_POR_DEFECTO, perfil = 'driving', timeoutMs = 10000, fetchFn = fetch } = {}) {
    this.urlBase = urlBase;
    this.perfil = perfil;
    this.timeoutMs = timeoutMs;
    this.fetchFn = fetchFn;
    /** Rutas ya obtenidas, indexadas por la URL de la petición. */
    this.cache = new Map();
  }

  /**
   * Construye la URL de la petición a partir de las paradas.
   * @param {{lat:number, lng:number}[]} paradas  Al menos dos, en orden de recorrido.
   * @param {boolean} alternativas  true para pedir rutas alternativas.
   * @returns {string}
   */
  construirUrl(paradas, alternativas) {
    // OSRM recibe "lng,lat" separados por ";".
    const puntos = paradas.map((p) => `${p.lng},${p.lat}`).join(';');
    const parametros = `overview=full&geometries=geojson&alternatives=${alternativas}`;
    return `${this.urlBase}/route/v1/${this.perfil}/${puntos}?${parametros}`;
  }

  /**
   * Obtiene la ruta por calles reales que pasa por todas las paradas.
   * Las respuestas se guardan en caché: pedir la misma ruta dos veces
   * consulta a OSRM una sola vez.
   *
   * @param {{lat:number, lng:number}[]} paradas
   * @param {{alternativas?: boolean}} [opciones]
   * @returns {Promise<{principal: RutaOSRM, alternativas: RutaOSRM[]}>}
   * @throws {Error} Si las paradas no son válidas, OSRM no responde o no encuentra ruta.
   */
  async obtenerRuta(paradas, { alternativas = false } = {}) {
    validarParadas(paradas);
    const url = this.construirUrl(paradas, alternativas);
    if (this.cache.has(url)) return this.cache.get(url);

    let respuesta;
    try {
      respuesta = await this.fetchFn(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (error) {
      throw new Error(`OSRM no respondió: ${error.message}`);
    }
    if (!respuesta.ok) throw new Error(`OSRM respondió con estado HTTP ${respuesta.status}`);

    const ruta = convertirRespuesta(await respuesta.json());
    this.cache.set(url, ruta);
    return ruta;
  }
}

/**
 * @typedef {object} RutaOSRM
 * @property {{lat:number, lng:number}[]} coordenadas  Puntos del recorrido sobre las calles.
 * @property {number} distanciaM  Longitud total en metros.
 * @property {number} duracionS   Tiempo estimado con flujo libre, en segundos.
 * @property {{distanciaM:number, duracionS:number}[]} tramos  Un tramo por cada par de paradas consecutivas.
 */

/**
 * Convierte la respuesta JSON de OSRM al formato del proyecto.
 * Se exporta por separado para probarla sin red.
 * @param {object} json  Cuerpo de la respuesta de OSRM.
 * @returns {{principal: RutaOSRM, alternativas: RutaOSRM[]}}
 * @throws {Error} Si `code` no es "Ok".
 */
export function convertirRespuesta(json) {
  if (json?.code !== 'Ok' || !Array.isArray(json.routes) || json.routes.length === 0) {
    throw new Error(`OSRM no encontró ruta (code: ${json?.code ?? 'desconocido'})`);
  }
  const [principal, ...alternativas] = json.routes.map(convertirRuta);
  return { principal, alternativas };
}

/** Convierte una ruta de OSRM, pasando las coordenadas de [lng, lat] a { lat, lng }. */
function convertirRuta(ruta) {
  return {
    coordenadas: ruta.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
    distanciaM: ruta.distance,
    duracionS: ruta.duration,
    tramos: ruta.legs.map((leg) => ({ distanciaM: leg.distance, duracionS: leg.duration })),
  };
}

/** Comprueba que haya al menos dos paradas con coordenadas numéricas. */
function validarParadas(paradas) {
  if (!Array.isArray(paradas) || paradas.length < 2) {
    throw new Error('Se necesitan al menos dos paradas para calcular una ruta');
  }
  for (const p of paradas) {
    if (!Number.isFinite(p?.lat) || !Number.isFinite(p?.lng)) {
      throw new Error(`Parada con coordenadas inválidas: ${JSON.stringify(p)}`);
    }
  }
}