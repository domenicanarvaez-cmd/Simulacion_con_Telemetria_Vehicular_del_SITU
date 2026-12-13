/**
 * Asignación de cada bus al tramo más cercano de su ruta (RUT-6).
 *
 * Trabaja sobre la red que arma RUT-4 (`construirRedDesdeOSRM`): cada tramo
 * une dos paradas consecutivas y guarda su trazado (`coordenadas`). Un tramo
 * se ve como una polilínea, es decir, una cadena de segmentos rectos entre
 * puntos del trazado.
 *
 * Para cada trama:
 *   1. Primera trama de la unidad (o si cambió de trayecto): se revisan todos
 *      los tramos de su línea. O(S), con S segmentos de la línea.
 *   2. Tramas siguientes: el bus avanza en orden, así que basta revisar el
 *      tramo actual y el siguiente. O(s), con s segmentos de esos dos tramos.
 *      Si el bus quedó lejos de ambos (desvío, salto de señal), se vuelve a
 *      revisar la línea completa.
 *
 * El estado de cada unidad vive en arreglos tipados reservados al iniciar,
 * igual que en `seguimientoFlota.js`. Las distancias usan las funciones de
 * geodesia de `shared/geo.js`.
 */

import { distanciaMetros, distanciaPuntoSegmento } from '../../../shared/geo.js';

/** Distancia (m) a partir de la cual se vuelve a buscar en toda la línea. */
const UMBRAL_BUSQUEDA_COMPLETA_M = 40;

export class AsignadorTramos {
  /**
   * @param {{
   *   tramos: {id:number, a:string, b:string, km:number, coordenadas:{lat:number,lng:number}[]}[],
   *   lineas: {id:number, nombre:string, nodos:string[]}[]
   * }} red  Red de `construirRedDesdeOSRM` (RUT-4).
   * @param {{maxUnidades:number, umbralM?:number}} opciones
   */
  constructor(red, { maxUnidades, umbralM = UMBRAL_BUSQUEDA_COMPLETA_M }) {
    this.tramos = red.tramos;
    this.maxUnidades = maxUnidades;
    this.umbralM = umbralM;

    const idPorClave = new Map(red.tramos.map((t) => [`${t.a}→${t.b}`, t.id]));
    /** Por cada línea, los ids de sus tramos en orden de recorrido. */
    this.tramosDeLinea = red.lineas.map((l) => {
      const ids = [];
      for (let i = 0; i + 1 < l.nodos.length; i++) {
        const id = idPorClave.get(`${l.nodos[i]}→${l.nodos[i + 1]}`);
        if (id !== undefined) ids.push(id); // paradas repetidas seguidas no forman tramo
      }
      return ids;
    });
    /** Índice de línea por su id o su nombre (p. ej. 0 o "L2_IDA"). */
    this.indiceLinea = new Map();
    red.lineas.forEach((l, i) => {
      this.indiceLinea.set(String(l.id).toUpperCase(), i);
      this.indiceLinea.set(String(l.nombre).toUpperCase(), i);
    });

    this.linea = new Int16Array(maxUnidades).fill(-1);
    /** Posición del tramo asignado dentro de la línea (no el id del tramo). */
    this.posicion = new Int32Array(maxUnidades).fill(-1);
    this.distanciaM = new Float64Array(maxUnidades);
    /** Avance dentro del tramo, de 0 (parada de inicio) a 1 (parada final). */
    this.avance = new Float64Array(maxUnidades);
  }

  /**
   * Busca el tramo más cercano entre las posiciones [desde, hasta] de una línea.
   * @returns {{posicion:number, distanciaM:number, avance:number}|null}
   */
  buscar(l, lat, lng, desde = 0, hasta = this.tramosDeLinea[l].length - 1) {
    const ids = this.tramosDeLinea[l];
    let mejor = null;
    for (let p = Math.max(0, desde); p <= Math.min(hasta, ids.length - 1); p++) {
      const r = this.#distanciaATramo(this.tramos[ids[p]], lat, lng);
      if (mejor === null || r.distanciaM < mejor.distanciaM) mejor = { posicion: p, ...r };
    }
    return mejor;
  }

  /**
   * Asigna una unidad al tramo más cercano de su línea.
   * @param {number} unidadId  Desde 1.
   * @param {number|string} linea  Índice, id o nombre de la línea (p. ej. "L2_Ida").
   * @returns {{tramoId:number, a:string, b:string, distanciaM:number, avance:number, fueraDeRuta:boolean}|null}
   *   null si la unidad está fuera de rango o la línea no existe. `fueraDeRuta`
   *   es true si ni el tramo más cercano está a menos de `umbralM` (p. ej. el bus
   *   pasó la última parada registrada o se desvió).
   */
  asignar(unidadId, linea, lat, lng) {
    const u = unidadId - 1;
    if (u < 0 || u >= this.maxUnidades) return null;
    const l = typeof linea === 'number' && linea >= 0 && linea < this.tramosDeLinea.length
      ? linea
      : this.indiceLinea.get(String(linea).toUpperCase());
    if (l === undefined || this.tramosDeLinea[l].length === 0) return null;

    let r = null;
    if (this.linea[u] === l && this.posicion[u] >= 0) {
      // Camino rápido: tramo actual y el siguiente.
      r = this.buscar(l, lat, lng, this.posicion[u], this.posicion[u] + 1);
      if (r.distanciaM > this.umbralM) r = null;
    }
    if (r === null) r = this.buscar(l, lat, lng);

    this.linea[u] = l;
    this.posicion[u] = r.posicion;
    this.distanciaM[u] = r.distanciaM;
    this.avance[u] = r.avance;
    return this.tramoDe(unidadId);
  }

  /** Último tramo asignado a una unidad, o null si aún no tiene. O(1). */
  tramoDe(unidadId) {
    const u = unidadId - 1;
    if (u < 0 || u >= this.maxUnidades || this.posicion[u] < 0) return null;
    const t = this.tramos[this.tramosDeLinea[this.linea[u]][this.posicion[u]]];
    return {
      tramoId: t.id, a: t.a, b: t.b,
      distanciaM: this.distanciaM[u],
      avance: this.avance[u],
      fueraDeRuta: this.distanciaM[u] > this.umbralM,
    };
  }

  /** Cuántas unidades hay en cada tramo (para el dashboard). O(n). */
  unidadesPorTramo() {
    const cuenta = new Uint16Array(this.tramos.length);
    for (let u = 0; u < this.maxUnidades; u++) {
      if (this.posicion[u] >= 0) cuenta[this.tramosDeLinea[this.linea[u]][this.posicion[u]]]++;
    }
    return cuenta;
  }

  /** Distancia del punto al trazado de un tramo y avance (0..1) por longitud. */
  #distanciaATramo(tramo, lat, lng) {
    const c = tramo.coordenadas;
    if (c.length === 1) return { distanciaM: distanciaMetros(lat, lng, c[0].lat, c[0].lng), avance: 0 };
    let mejorD = Infinity, mejorM = 0, recorrido = 0;
    for (let i = 0; i + 1 < c.length; i++) {
      const largo = distanciaMetros(c[i].lat, c[i].lng, c[i + 1].lat, c[i + 1].lng);
      const { distanciaM, t } = distanciaPuntoSegmento(lat, lng, c[i], c[i + 1]);
      if (distanciaM < mejorD) { mejorD = distanciaM; mejorM = recorrido + t * largo; }
      recorrido += largo;
    }
    return { distanciaM: mejorD, avance: recorrido > 0 ? mejorM / recorrido : 0 };
  }
}
