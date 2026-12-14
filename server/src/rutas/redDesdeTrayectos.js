/**
 * Red vial propia a partir de los trazados reales del SITU (RUT-9).
 *
 * Arma un grafo dirigido con los vértices de los trayectos de
 * `shared/rutasSitu.js` (las calles que recorren los buses): cada vértice es
 * un nodo y cada par de vértices seguidos, un tramo en el sentido del
 * trayecto. Los vértices a menos de `radioUnionM` metros se unen en un solo
 * nodo, para que los trayectos que comparten calles queden conectados.
 *
 * Con esta red, Dijkstra (grafo + montículo mínimo de la materia) puede
 * calcular caminos entre paradas sin depender de OSRM.
 */
import { distanciaMetros } from '../../../shared/geo.js';
import { Grafo } from './grafo.js';

/** Tamaño de celda de la tabla de búsqueda (grados, ≈ 55 m). */
const CELDA = 0.0005;

/**
 * @param {{vertices:{lat:number, lon?:number, lng?:number}[]}[]} trayectos
 * @param {{radioUnionM?:number}} [opciones]
 * @returns {{grafo: Grafo, nodoMasCercano: (lat:number, lng:number) => {id:number, distanciaM:number}}}
 */
export function redDesdeTrayectos(trayectos, { radioUnionM = 15 } = {}) {
  const grafo = new Grafo();
  /** Celda "fila,columna" → ids de los nodos que caen en ella. */
  const celdas = new Map();
  const claveCelda = (lat, lng) => `${Math.floor(lat / CELDA)},${Math.floor(lng / CELDA)}`;

  /** Busca en la celda del punto y en sus 8 vecinas. O(1) en promedio. */
  function buscarCerca(lat, lng, radioM) {
    const f = Math.floor(lat / CELDA), c = Math.floor(lng / CELDA);
    let mejor = null;
    for (let df = -1; df <= 1; df++) {
      for (let dc = -1; dc <= 1; dc++) {
        for (const id of celdas.get(`${f + df},${c + dc}`) ?? []) {
          const n = grafo.nodos.get(id);
          const d = distanciaMetros(lat, lng, n.lat, n.lng);
          if (d <= radioM && (mejor === null || d < mejor.distanciaM)) mejor = { id, distanciaM: d };
        }
      }
    }
    return mejor;
  }

  function nodoPara(lat, lng) {
    const cerca = buscarCerca(lat, lng, radioUnionM);
    if (cerca) return cerca.id;
    const id = grafo.numNodos;
    grafo.agregarNodo(id, lat, lng);
    const k = claveCelda(lat, lng);
    if (!celdas.has(k)) celdas.set(k, []);
    celdas.get(k).push(id);
    return id;
  }

  for (const t of trayectos) {
    let anterior = null;
    for (const v of t.vertices) {
      const id = nodoPara(v.lat, v.lon ?? v.lng);
      if (anterior !== null && anterior !== id && grafo.buscarTramo(anterior, id) < 0) {
        const a = grafo.nodos.get(anterior), b = grafo.nodos.get(id);
        grafo.agregarTramo(anterior, id, distanciaMetros(a.lat, a.lng, b.lat, b.lng) / 1000);
      }
      anterior = id;
    }
  }

  /** Nodo de la red más cercano a un punto (para ubicar una parada). O(V). */
  function nodoMasCercano(lat, lng) {
    let mejor = null;
    for (const n of grafo.nodos.values()) {
      const d = distanciaMetros(lat, lng, n.lat, n.lng);
      if (mejor === null || d < mejor.distanciaM) mejor = { id: n.id, distanciaM: d };
    }
    return mejor;
  }

  return { grafo, nodoMasCercano };
}
