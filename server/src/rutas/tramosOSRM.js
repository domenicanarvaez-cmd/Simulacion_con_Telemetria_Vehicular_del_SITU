/**
 * División de las rutas de OSRM en tramos entre paradas (RUT-4).
 *
 * Convierte el recorrido que devuelve OSRM para cada línea en la descripción
 * de red que usa el resto del servidor ({ nodos, tramos, lineas }):
 *   - nodo  = parada del SITU (las paradas compartidas por varias líneas son un solo nodo);
 *   - tramo = calle recorrida entre dos paradas consecutivas, con su distancia,
 *             su duración a flujo libre y su trazado.
 *
 * La red resultante se carga con `Grafo.desdeRed` y su número de tramos define
 * el tamaño del `AcumuladorTramos`, donde cada pasada se registra en O(1).
 */
import { distanciaMetros } from '../../../shared/geo.js';
import { Grafo } from './grafo.js';
import { AcumuladorTramos } from './acumuladorTramos.js';

/**
 * Convierte las paradas de un trayecto de `shared/rutasSitu.js` al formato
 * del proyecto. Ese archivo usa `lon`; el servidor usa `lng`.
 * @param {{paradas:{id:string, lat:number, lon:number}[]}} trayecto
 * @returns {{id:string, lat:number, lng:number}[]}
 */
export function paradasDeTrayecto(trayecto) {
  return trayecto.paradas.map((p) => ({ id: p.id, lat: p.lat, lng: p.lon ?? p.lng }));
}

/**
 * Divide la geometría de una ruta de OSRM en un tramo por cada par de paradas
 * consecutivas. O(G + P), con G puntos de geometría y P paradas.
 *
 * OSRM entrega la geometría completa en una sola lista de puntos y, aparte,
 * la distancia de cada tramo (`tramos`). El corte entre tramos se ubica en el
 * punto de la geometría cuya distancia acumulada es la más cercana a la suma
 * de las distancias de los tramos anteriores. Recorrer la geometría en orden
 * evita confundir paradas cuando la ruta pasa dos veces por el mismo lugar.
 *
 * @param {import('./clienteOSRM.js').RutaOSRM} ruta
 * @param {{id:string}[]} paradas  Las mismas paradas, en el mismo orden, con que se pidió la ruta.
 * @returns {{a:string, b:string, km:number, duracionLibreS:number, coordenadas:{lat:number,lng:number}[]}[]}
 * @throws {Error} Si el número de tramos de OSRM no coincide con las paradas.
 */
export function dividirEnTramos(ruta, paradas) {
  if (ruta.tramos.length !== paradas.length - 1) {
    throw new Error(`OSRM devolvió ${ruta.tramos.length} tramos para ${paradas.length} paradas`);
  }
  const puntos = ruta.coordenadas;
  const acumulada = distanciasAcumuladas(puntos);
  // Escala la distancia de OSRM a la medida sobre la geometría (Haversine).
  const escala = ruta.distanciaM > 0 ? acumulada[acumulada.length - 1] / ruta.distanciaM : 0;

  const resultado = [];
  let inicio = 0;
  let objetivo = 0;
  for (let i = 0; i < ruta.tramos.length; i++) {
    const tramo = ruta.tramos[i];
    objetivo += tramo.distanciaM * escala;
    const fin = i === ruta.tramos.length - 1 ? puntos.length - 1 : indiceMasCercano(acumulada, objetivo, inicio);
    resultado.push({
      a: paradas[i].id,
      b: paradas[i + 1].id,
      km: tramo.distanciaM / 1000,
      duracionLibreS: tramo.duracionS,
      coordenadas: puntos.slice(inicio, fin + 1),
    });
    inicio = fin;
  }
  return resultado;
}

/**
 * Construye la red del SITU a partir de las rutas de OSRM de cada línea.
 * Las paradas y los tramos repetidos entre líneas se agregan una sola vez.
 *
 * @param {{id:number, nombre:string, color:string, paradas:{id:string,lat:number,lng:number}[], ruta:import('./clienteOSRM.js').RutaOSRM}[]} lineas
 * @returns {{
 *   nodos: {id:string, lat:number, lng:number}[],
 *   tramos: {id:number, a:string, b:string, km:number, duracionLibreS:number, coordenadas:{lat:number,lng:number}[]}[],
 *   lineas: {id:number, nombre:string, color:string, nodos:string[], paradas:string[]}[]
 * }}
 */
export function construirRedDesdeOSRM(lineas) {
  const nodos = new Map();
  const tramos = [];
  /** Id de tramo por clave "a→b", para no repetir tramos compartidos. */
  const indiceTramos = new Map();

  const red = { nodos: [], tramos, lineas: [] };
  for (const linea of lineas) {
    for (const p of linea.paradas) {
      if (!nodos.has(p.id)) nodos.set(p.id, { id: p.id, lat: p.lat, lng: p.lng });
    }
    for (const t of dividirEnTramos(linea.ruta, linea.paradas)) {
      const clave = `${t.a}→${t.b}`;
      if (t.a === t.b || indiceTramos.has(clave)) continue;
      indiceTramos.set(clave, tramos.length);
      tramos.push({ id: tramos.length, ...t });
    }
    const ids = linea.paradas.map((p) => p.id);
    red.lineas.push({ id: linea.id, nombre: linea.nombre, color: linea.color, nodos: ids, paradas: ids });
  }
  red.nodos = [...nodos.values()];
  return red;
}

/**
 * Crea el grafo y el acumulador de tramos a partir de la red de OSRM.
 * @param {ReturnType<typeof construirRedDesdeOSRM>} red
 * @returns {{grafo: Grafo, acumulador: AcumuladorTramos}}
 */
export function crearEstructuras(red) {
  const grafo = Grafo.desdeRed(red);
  return { grafo, acumulador: new AcumuladorTramos(grafo.numTramos) };
}

/** Distancia acumulada en metros desde el primer punto hasta cada punto. */
function distanciasAcumuladas(puntos) {
  const acumulada = new Float64Array(puntos.length);
  for (let i = 1; i < puntos.length; i++) {
    const p = puntos[i - 1], q = puntos[i];
    acumulada[i] = acumulada[i - 1] + distanciaMetros(p.lat, p.lng, q.lat, q.lng);
  }
  return acumulada;
}

/**
 * Índice, desde `inicio`, cuya distancia acumulada es la más cercana a
 * `objetivo`. Como la distancia acumulada solo crece, la búsqueda se detiene
 * en cuanto deja de acercarse.
 */
function indiceMasCercano(acumulada, objetivo, inicio) {
  let i = inicio;
  while (i + 1 < acumulada.length && Math.abs(acumulada[i + 1] - objetivo) <= Math.abs(acumulada[i] - objetivo)) i++;
  return i;
}
