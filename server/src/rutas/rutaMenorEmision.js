/**
 * Ruta alternativa de menor emisión (RUT-8).
 *
 * Para cada tramo de una ruta del SITU (par de paradas consecutivas) pide a
 * OSRM el camino normal y sus rutas alternativas (`alternatives=true`),
 * estima los kg de CO₂ de cada una y recomienda la que menos emite.
 *
 * Penalización por congestión: OSRM da el tiempo con calles vacías. Cada
 * pedazo del recorrido que cae en una zona de congestión activa a esa hora
 * (SHA-2) tarda 1 / factorVelocidad veces más; ese tiempo extra se cuenta
 * como tiempo detenido (motor en ralentí). Con la fórmula de RUT-7:
 *   kg CO₂ = km × factor_km + minutos detenido × factor_ralentí
 * Si entre dos paradas no hay alternativa, en los tramos congestionados se
 * prueba un desvío más largo que omite paradas (ver `recomendarRuta`).
 * Un tramo está congestionado si su índice (tiempo real / tiempo libre) es
 * mayor o igual a `config.congestion.umbralIndice`, igual que en RUT-5.
 */
import { distanciaMetros } from '../../../shared/geo.js';
import { zonaEn as zonaEnLoja } from '../../../shared/zonasCongestion.js';
import { factoresEmision, kgCO2PorRecorrido } from './emisiones.js';
import { config } from '../config.js';

/**
 * Estima tiempo, tiempo detenido y CO₂ de un recorrido de OSRM a una hora dada.
 * Recorre la geometría una vez: O(G), con G puntos.
 *
 * @param {import('./clienteOSRM.js').RutaOSRM} ruta
 * @param {object} opciones
 * @param {number} opciones.hora  Hora del día (0-23.99).
 * @param {(lat:number, lng:number, hora:number) => ({factorVelocidad:number}|null)} [opciones.zonaEn]
 * @param {{consumoLporKm:number, consumoRalentiLporH:number, factorKgCO2porL:number}} [opciones.factores]
 * @param {number} [opciones.minutosEnParada]  Detención fija al llegar a la parada.
 * @param {number} [opciones.umbralIndice]
 */
export function estimarRecorrido(ruta, {
  hora,
  zonaEn = zonaEnLoja,
  factores = config.factores,
  minutosEnParada = config.alternativas.minutosEnParada,
  umbralIndice = config.congestion.umbralIndice,
}) {
  const c = ruta.coordenadas;
  const largos = [];
  let largoTotal = 0;
  for (let i = 0; i + 1 < c.length; i++) {
    const d = distanciaMetros(c[i].lat, c[i].lng, c[i + 1].lat, c[i + 1].lng);
    largos.push(d);
    largoTotal += d;
  }

  let segundosExtra = 0;
  let metrosCongestionados = 0;
  for (let i = 0; i < largos.length; i++) {
    const zona = zonaEn((c[i].lat + c[i + 1].lat) / 2, (c[i].lng + c[i + 1].lng) / 2, hora);
    if (!zona) continue;
    const segundosLibre = largoTotal > 0 ? ruta.duracionS * (largos[i] / largoTotal) : 0;
    segundosExtra += segundosLibre * (1 / zona.factorVelocidad - 1);
    metrosCongestionados += largos[i];
  }

  const km = ruta.distanciaM / 1000;
  const minutosDetenido = minutosEnParada + segundosExtra / 60;
  const minutos = ruta.duracionS / 60 + minutosDetenido;
  const indice = ruta.duracionS > 0 ? (ruta.duracionS + segundosExtra) / ruta.duracionS : 1;
  return {
    km,
    minutos,
    minutosDetenido,
    kgCO2: kgCO2PorRecorrido(km, minutosDetenido, factoresEmision(factores)),
    indice,
    congestionado: indice >= umbralIndice,
    metrosCongestionados,
  };
}

/**
 * Compara el camino normal de un tramo con sus alternativas y elige el de
 * menor CO₂. Hace una petición a OSRM.
 *
 * @param {{obtenerRuta: Function}} cliente  `ClienteOSRM` (RUT-2).
 * @param {{id:string, lat:number, lng:number}} a  Parada de inicio.
 * @param {{id:string, lat:number, lng:number}} b  Parada final.
 * @param {Parameters<typeof estimarRecorrido>[1]} opciones
 */
export async function recomendarTramo(cliente, a, b, opciones) {
  const { principal, alternativas } = await cliente.obtenerRuta([a, b], { alternativas: true });
  const candidatas = [principal, ...alternativas].map((ruta) => ({
    ...estimarRecorrido(ruta, opciones),
    coordenadas: ruta.coordenadas,
  }));
  let mejor = 0;
  for (let i = 1; i < candidatas.length; i++) if (candidatas[i].kgCO2 < candidatas[mejor].kgCO2) mejor = i;

  const original = candidatas[0];
  const recomendada = candidatas[mejor];
  return {
    a: a.id,
    b: b.id,
    alternativasEncontradas: alternativas.length,
    original: sinGeometria(original),
    recomendada: { ...sinGeometria(recomendada), coordenadas: mejor > 0 ? recomendada.coordenadas : undefined },
    cambia: mejor > 0,
    ahorroKgCO2: original.kgCO2 - recomendada.kgCO2,
  };
}

/**
 * Recomienda el recorrido de menor emisión para una ruta del SITU y calcula
 * cuánto CO₂ ahorra frente a la original.
 *
 * 1. Tramo por tramo: el camino normal entre dos paradas seguidas contra sus
 *    alternativas.
 * 2. Desvíos: entre paradas seguidas suele haber pocos cientos de metros y
 *    OSRM casi nunca encuentra alternativas. Por eso, en cada tramo
 *    congestionado se pide además un camino más largo, desde la parada
 *    anterior hasta `paradasDespues` paradas después, para que OSRM pueda
 *    rodear la zona. Si emite menos que los tramos originales que reemplaza,
 *    se recomienda como desvío, indicando las paradas que se omiten. Solo se
 *    acepta si recorre al menos `congestionEvitadaMinimaM` metros menos dentro
 *    de zonas congestionadas: si va por las mismas calles, el ahorro vendría
 *    solo de no parar, y eso no es una ruta alternativa.
 *
 * Las peticiones van una tras otra, con una pausa entre ellas, porque el
 * servidor público de OSRM admite pocas por segundo (docs/osrm.md).
 *
 * @param {{obtenerRuta: Function}} cliente
 * @param {{id:string, lat:number, lng:number}[]} paradas  En orden de recorrido.
 * @param {Parameters<typeof estimarRecorrido>[1] & {pausaMs?:number, paradasDespues?:number, congestionEvitadaMinimaM?:number}} opciones
 */
export async function recomendarRuta(cliente, paradas, {
  pausaMs = config.alternativas.pausaMs,
  paradasDespues = config.alternativas.paradasDespues,
  congestionEvitadaMinimaM = config.alternativas.congestionEvitadaMinimaM,
  ...opciones
}) {
  const pausar = async () => { if (pausaMs > 0) await new Promise((r) => setTimeout(r, pausaMs)); };
  const ps = paradas.filter((p, i) => i === 0 || p.id !== paradas[i - 1].id);

  // 1. Tramo por tramo (tramo i = parada i → parada i + 1).
  const tramos = [];
  for (let i = 0; i + 1 < ps.length; i++) {
    if (i > 0) await pausar();
    tramos.push(await recomendarTramo(cliente, ps[i], ps[i + 1], opciones));
  }

  // 2. Desvíos alrededor de los tramos congestionados que no tuvieron alternativa.
  const desvios = [];
  let cubiertoHasta = -1; // último tramo ya reemplazado por un desvío
  for (let i = 0; i < tramos.length; i++) {
    if (i <= cubiertoHasta || !tramos[i].original.congestionado || tramos[i].cambia) continue;
    const desde = Math.max(0, i - 1, cubiertoHasta + 1);
    const hasta = Math.min(ps.length - 1, i + paradasDespues); // índice de parada final
    if (hasta - desde < 2) continue; // un solo tramo: ya se probó en el paso 1
    await pausar();
    const d = await recomendarTramo(cliente, ps[desde], ps[hasta], opciones);
    const reemplazados = tramos.slice(desde, hasta);
    const kgOriginal = reemplazados.reduce((s, t) => s + t.recomendada.kgCO2, 0);
    const metrosCongOriginal = reemplazados.reduce((s, t) => s + t.recomendada.metrosCongestionados, 0);
    const metrosEvitados = metrosCongOriginal - d.recomendada.metrosCongestionados;
    // Solo cuenta si de verdad rodea la congestión. Si va por las mismas calles,
    // el "ahorro" saldría solo de no detenerse en las paradas omitidas.
    if (metrosEvitados < congestionEvitadaMinimaM || d.recomendada.kgCO2 >= kgOriginal) continue;
    desvios.push({
      desde: ps[desde].id,
      hasta: ps[hasta].id,
      tramosReemplazados: [desde, hasta - 1],
      paradasOmitidas: ps.slice(desde + 1, hasta).map((p) => p.id),
      original: {
        km: reemplazados.reduce((s, t) => s + t.recomendada.km, 0),
        minutos: reemplazados.reduce((s, t) => s + t.recomendada.minutos, 0),
        kgCO2: kgOriginal,
      },
      recomendada: { ...d.recomendada, coordenadas: d.cambia ? d.recomendada.coordenadas : undefined },
      metrosCongestionadosEvitados: metrosEvitados,
      ahorroKgCO2: kgOriginal - d.recomendada.kgCO2,
    });
    cubiertoHasta = hasta - 1;
  }

  // Totales: los tramos que no reemplaza ningún desvío, más los desvíos.
  const cubierto = new Set();
  for (const d of desvios) for (let t = d.tramosReemplazados[0]; t <= d.tramosReemplazados[1]; t++) cubierto.add(t);
  const sumar = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
  const libres = tramos.filter((_, i) => !cubierto.has(i));
  const total = (campo) => sumar(libres, (t) => t.recomendada[campo]) + sumar(desvios, (d) => d.recomendada[campo]);

  const kgOriginal = sumar(tramos, (t) => t.original.kgCO2);
  const kgRecomendada = total('kgCO2');
  return {
    hora: opciones.hora,
    original: {
      km: sumar(tramos, (t) => t.original.km),
      minutos: sumar(tramos, (t) => t.original.minutos),
      kgCO2: kgOriginal,
    },
    recomendada: { km: total('km'), minutos: total('minutos'), kgCO2: kgRecomendada },
    ahorroKgCO2: kgOriginal - kgRecomendada,
    ahorroPorcentaje: kgOriginal > 0 ? (1 - kgRecomendada / kgOriginal) * 100 : 0,
    tramosCongestionados: tramos.filter((t) => t.original.congestionado).length,
    tramosCambiados: tramos.filter((t, i) => t.cambia && !cubierto.has(i)).length,
    paradasOmitidas: desvios.flatMap((d) => d.paradasOmitidas),
    tramos,
    desvios,
  };
}

function sinGeometria({ coordenadas, ...resto }) {
  return resto;
}
