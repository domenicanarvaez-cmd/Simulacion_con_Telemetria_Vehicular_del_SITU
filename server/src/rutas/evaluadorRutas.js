/**
 * Evaluación de líneas y propuesta de rutas optimizadas (RF-09 y RF-10).
 *
 * Combina el grafo vial con los tiempos observados por tramo para:
 *  1. Evaluar cada línea: distancia, tiempo, velocidad promedio, tiempo
 *     detenido, combustible y CO₂ estimados.
 *  2. Buscar con Dijkstra el recorrido de menor tiempo entre los extremos
 *     de la línea y compararlo con el recorrido actual.
 *  3. Comparar por tramo el tiempo sin tráfico (OSRM) con el tiempo real
 *     (telemetría), marcar los tramos congestionados y ordenar los más
 *     lentos (RUT-5).
 *  4. Estimar los kg de CO₂ por tramo y por ruta con la telemetría (RUT-7).
 */
import { MonticuloMin } from './monticuloMin.js';
import { Heap } from '../heap/heap.js';
import { litrosEstimados, kgCO2Estimados, factoresEmision, kgCO2PorRecorrido, sumar } from './emisiones.js';
import { config } from '../config.js';

export class EvaluadorRutas {
  /**
   * @param {import('./grafo.js').Grafo} grafo
   * @param {import('./acumuladorTramos.js').AcumuladorTramos} acumulador
   * @param {{consumoLporKm:number, consumoRalentiLporH:number, factorKgCO2porL:number, velocidadReferenciaKmh:number}} factores
   * @param {{umbralIndice:number, pasadasMinimas:number}} [congestion]
   */
  constructor(grafo, acumulador, factores, congestion = config.congestion) {
    this.grafo = grafo;
    this.acumulador = acumulador;
    this.factores = factores;
    this.congestion = congestion;
  }

  /**
   * Tiempo esperado de un tramo sin tráfico, en segundos. Usa la duración de
   * OSRM y, si el tramo no la tiene, la velocidad de referencia.
   */
  tiempoLibreTramo(idTramo) {
    const tramo = this.grafo.tramos[idTramo];
    if (tramo.duracionLibreS > 0) return tramo.duracionLibreS;
    return (tramo.km / this.factores.velocidadReferenciaKmh) * 3600;
  }

  /**
   * Compara el tiempo esperado con el real de un tramo. O(1).
   * `indice` es tiempo real / tiempo sin tráfico: 1 = flujo libre, 2 = tarda el doble.
   * Vale NaN mientras el tramo no tenga las pasadas mínimas.
   */
  evaluarTramo(idTramo) {
    const { a, b, km } = this.grafo.tramos[idTramo];
    const pasadas = this.acumulador.pasadas[idTramo];
    const segundosLibre = this.tiempoLibreTramo(idTramo);
    const segundosReal = this.acumulador.tiempoPromedio(idTramo);
    const evaluable = pasadas >= this.congestion.pasadasMinimas;
    const indice = evaluable ? segundosReal / segundosLibre : NaN;
    return {
      id: idTramo,
      a,
      b,
      km,
      pasadas,
      segundosLibre,
      segundosReal,
      indice,
      congestionado: evaluable && indice >= this.congestion.umbralIndice,
    };
  }

  /** Evaluación de todos los tramos del grafo. O(E). */
  evaluarTramos() {
    return this.grafo.tramos.map((t) => this.evaluarTramo(t.id));
  }

  /**
   * Los `k` tramos más lentos respecto a su tiempo sin tráfico, de mayor a
   * menor índice. Solo considera tramos evaluables.
   *
   * Usa un Heap de mínimos de tamaño k: su raíz es el menos lento de los
   * guardados y se reemplaza cuando aparece uno más lento. O(E log k).
   * @param {number} k
   */
  tramosMasLentos(k) {
    if (k <= 0) return [];
    const heap = new Heap((x, y) => x.indice - y.indice);
    for (const t of this.grafo.tramos) {
      const tramo = this.evaluarTramo(t.id);
      if (Number.isNaN(tramo.indice)) continue;
      if (heap.tamano() < k) heap.insertar(tramo);
      else if (tramo.indice > heap.verRaiz().indice) {
        heap.extraer();
        heap.insertar(tramo);
      }
    }
    const ranking = [];
    while (!heap.estaVacio()) ranking.push(heap.extraer());
    return ranking.reverse();
  }

  /**
   * Tiempo estimado de un tramo en segundos. Usa el promedio observado y,
   * si aún no hay datos, la velocidad de referencia.
   */
  tiempoTramo(idTramo) {
    const observado = this.acumulador.tiempoPromedio(idTramo);
    if (!Number.isNaN(observado)) return observado;
    return (this.grafo.tramos[idTramo].km / this.factores.velocidadReferenciaKmh) * 3600;
  }

  /**
   * Indicadores de un recorrido dado como lista de ids de tramo.
   * @param {number[]} tramos
   */
  evaluarRecorrido(tramos) {
    const km = sumar(tramos, (t) => this.grafo.tramos[t].km);
    const segundos = sumar(tramos, (t) => this.tiempoTramo(t));
    const segundosDetenido = sumar(tramos, (t) => this.acumulador.detenidoPromedio(t));
    const litros = litrosEstimados(km, segundosDetenido, this.factores);
    return {
      km,
      minutos: segundos / 60,
      velocidadKmh: segundos > 0 ? km / (segundos / 3600) : 0,
      minutosDetenido: segundosDetenido / 60,
      litros,
      kgCO2: kgCO2Estimados(litros, this.factores),
      cobertura: tramos.filter((t) => this.acumulador.tieneDatos(t)).length / Math.max(tramos.length, 1),
    };
  }

  /** Ids de tramo de un recorrido dado como lista de nodos. */
  tramosDeRecorrido(nodos) {
    const tramos = [];
    for (let i = 0; i + 1 < nodos.length; i++) tramos.push(this.grafo.buscarTramo(nodos[i], nodos[i + 1]));
    return tramos;
  }

  /**
   * Camino de menor tiempo entre dos nodos con Dijkstra. O((V + E) log V).
   * @returns {{nodos:number[], tramos:number[], segundos:number}|null}
   */
  caminoMasRapido(origen, destino) {
    const distancia = new Map([[origen, 0]]);
    const tramoPrevio = new Map();
    const visitados = new Set();
    const cola = new MonticuloMin();
    cola.insertar(origen, 0);

    while (!cola.estaVacio()) {
      const { valor: nodo, costo } = cola.extraerMin();
      if (visitados.has(nodo)) continue;
      visitados.add(nodo);
      if (nodo === destino) break;

      for (const t of this.grafo.tramosDesde(nodo)) {
        const vecino = this.grafo.tramos[t].b;
        const nuevo = costo + this.tiempoTramo(t);
        if (nuevo < (distancia.get(vecino) ?? Infinity)) {
          distancia.set(vecino, nuevo);
          tramoPrevio.set(vecino, t);
          cola.insertar(vecino, nuevo);
        }
      }
    }

    if (!distancia.has(destino)) return null;
    const tramos = [];
    for (let n = destino; n !== origen; n = this.grafo.tramos[tramoPrevio.get(n)].a) tramos.push(tramoPrevio.get(n));
    tramos.reverse();
    const nodos = [origen, ...tramos.map((t) => this.grafo.tramos[t].b)];
    return { nodos, tramos, segundos: distancia.get(destino) };
  }

  /**
   * Evalúa una línea en sentido de ida y la compara con la ruta más rápida
   * entre sus extremos.
   * @param {{id:number, nombre:string, color:string, ruta:import('../../../shared/listaDoble.js').ListaDoble}} linea
   */
  evaluarLinea(linea, nodosOriginales = null) {
    const tramosActuales = [];
    for (let n = linea.ruta.cabeza; n.siguiente !== null; n = n.siguiente) tramosActuales.push(n.tramoSiguiente);

    const actual = this.evaluarRecorrido(tramosActuales);
    const camino = this.caminoMasRapido(linea.ruta.cabeza.nodoId, linea.ruta.cola.nodoId);
    const propuesta = camino ? { ...this.evaluarRecorrido(camino.tramos), nodos: camino.nodos } : null;
    const mismaRuta = propuesta !== null && propuesta.nodos.join() === linea.ruta.aArreglo().join();

    const nodos = linea.ruta.aArreglo();
    const modificada = nodosOriginales !== null && nodosOriginales.join() !== nodos.join();
    return {
      id: linea.id,
      nombre: linea.nombre,
      color: linea.color,
      nodos,
      modificada,
      original: modificada ? { ...this.evaluarRecorrido(this.tramosDeRecorrido(nodosOriginales)), nodos: nodosOriginales } : null,
      actual,
      propuesta,
      mismaRuta,
      ahorro: propuesta && !mismaRuta
        ? {
            minutos: actual.minutos - propuesta.minutos,
            kgCO2: actual.kgCO2 - propuesta.kgCO2,
            porcentajeTiempo: actual.minutos > 0 ? (1 - propuesta.minutos / actual.minutos) * 100 : 0,
          }
        : null,
    };
  }

  /**
   * Emisiones de CO₂ de un tramo (RUT-7). O(1).
   *  - kgCO2: lo que emite un bus en una pasada promedio por el tramo.
   *  - kgCO2Total: lo que emitieron todas las pasadas registradas.
   */
  emisionesTramo(idTramo) {
    const { a, b, km } = this.grafo.tramos[idTramo];
    const fe = factoresEmision(this.factores);
    const pasadas = this.acumulador.pasadas[idTramo];
    const minutosDetenido = this.acumulador.detenidoPromedio(idTramo) / 60;
    const kgCO2 = kgCO2PorRecorrido(km, minutosDetenido, fe);
    return { id: idTramo, a, b, km, pasadas, minutosDetenido, kgCO2, kgCO2Total: kgCO2 * pasadas };
  }

  /** Emisiones de todos los tramos de la red. O(E). */
  emisionesPorTramo() {
    return this.grafo.tramos.map((t) => this.emisionesTramo(t.id));
  }

  /**
   * Emisiones de una ruta dada como lista de nodos (p. ej. las paradas de
   * "L2_Ida"). Suma sus tramos. O(T), con T tramos de la ruta.
   * @param {Array<number|string>} nodos
   * @returns {{km:number, minutosDetenido:number, kgCO2:number, kgCO2Total:number, tramos:ReturnType<EvaluadorRutas['emisionesTramo']>[]}}
   */
  emisionesRuta(nodos) {
    const tramos = this.tramosDeRecorrido(nodos)
      .filter((t) => t >= 0)
      .map((t) => this.emisionesTramo(t));
    return {
      km: sumar(tramos, (t) => t.km),
      minutosDetenido: sumar(tramos, (t) => t.minutosDetenido),
      kgCO2: sumar(tramos, (t) => t.kgCO2),
      kgCO2Total: sumar(tramos, (t) => t.kgCO2Total),
      tramos,
    };
  }

  /** Velocidad promedio observada por tramo en km/h (null si no hay datos). */
  velocidadesPorTramo() {
    return this.grafo.tramos.map((t) => {
      if (!this.acumulador.tieneDatos(t.id)) return null;
      return t.km / (this.acumulador.tiempoPromedio(t.id) / 3600);
    });
  }
}
