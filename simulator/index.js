/**
 * Simulador de unidades del SITU (RF-02).
 *
 * Cada unidad pertenece a una ruta (rutaId: L2, L7 o L10, o el circuito de
 * prueba C1) y la recorre avanzando parada por parada: se mueve hasta la
 * siguiente parada, espera unos segundos y continúa. Un único temporizador
 * mueve todas las unidades y emite una trama por unidad en cada ciclo.
 *
 * Tipos de ruta (SIM-6):
 *  - Lineal: sus trayectos [ida, retorno] van en una lista doble. Al llegar al
 *    final de un trayecto la unidad pasa al otro y, en el extremo de la lista,
 *    invierte el sentido.
 *  - Circular: su trayecto va en una lista circular. Al llegar a la última
 *    parada la unidad sigue con la primera, sin invertir el sentido.
 *
 * Uso:
 *   node index.js [--unidades 234] [--busesporruta 0] [--hz 1] [--intervalo 0] [--duracion 0] [--invalidas 0] [--url http://localhost:3000] [--depurar 0] [--hora -1] [--semaforo 0.01] [--paradamin 5] [--paradamax 12] [--circular 0]
 *
 * Ejemplos:
 *   node index.js                                     carga realista (234 tramas/s)
 *   node index.js --unidades 100 --hz 10              carga de estrés del SRS (1 000 tramas/s)
 *   node index.js --invalidas 0.05                    5 % de tramas defectuosas (RNF-06)
 *   node index.js --unidades 3 --depurar 1            muestra en consola el avance de la unidad 1
 *   node index.js --circular 1 --depurar 2            agrega el circuito de prueba y muestra los cambios de trayecto
 */
import { io } from 'socket.io-client';
import { LISTA_RUTAS_SITU } from '../shared/rutasSitu.js';
import { distanciaMetros } from '../shared/geo.js';
import { zonaEn, ZONAS_CONGESTION } from '../shared/zonasCongestion.js';
import { ListaDoble } from '../shared/listaDoble.js';
import { ListaCircular } from '../shared/listaCircular.js';

/** Lee `--nombre valor` de la línea de comandos. */
function argumento(nombre, porDefecto) {
  const i = process.argv.indexOf(`--${nombre}`);
  if (i === -1 || i + 1 >= process.argv.length) return porDefecto;
  const valor = process.argv[i + 1];
  return typeof porDefecto === 'number' ? Number(valor) : valor;
}

const BUSES_POR_RUTA = argumento('busesporruta', 0); // 0 = usar --unidades
const CIRCULAR = argumento('circular', 0); // 1 = agrega el circuito de prueba C1
const UNIDADES = BUSES_POR_RUTA > 0
  ? BUSES_POR_RUTA * (LISTA_RUTAS_SITU.length + (CIRCULAR > 0 ? 1 : 0))
  : argumento('unidades', 234);
const INTERVALO_S = argumento('intervalo', 0); // segundos entre tramas; 0 = usar --hz
const HZ = INTERVALO_S > 0 ? 1 / INTERVALO_S : argumento('hz', 1);
const DURACION_S = argumento('duracion', 0);
const PROPORCION_INVALIDAS = argumento('invalidas', 0);
const URL = argumento('url', 'http://localhost:3000');
const DEPURAR = argumento('depurar', 0);
const HORA = argumento('hora', -1); // -1 = hora real; 0-23.99 fuerza una hora (para pruebas)

/** Velocidad de un bus en flujo libre (km/h) y límite urbano. */
const VELOCIDAD_LIBRE = 35;
const VELOCIDAD_MAXIMA = 50;
/** Duración de una detención en parada (s). */
const PARADA_MIN = argumento('paradamin', 5);
const PARADA_MAX = argumento('paradamax', 12);
/** Detenciones aleatorias tipo semáforo dentro de zonas de congestión (SIM-4). */
const SEMAFORO = {
  probPorSegundo: argumento('semaforo', 0.01), // probabilidad de detenerse por cada segundo en zona
  minS: 20, // detención mínima (s)
  maxS: 60, // detención máxima (s)
};
/** Identificador numérico de cada ruta en el contrato (docs/contrato.md). L2 = 1 coincide con el contrato; el resto se asigna dentro de 0 a 3. */
const RUTA_ID_CONTRATO = { L2: 1, L7: 2, L10: 3, C1: 0 };

// --- Rutas reales -----------------------------------------------------------
/**
 * Prepara un trayecto: calcula la distancia acumulada de cada vértice y a qué
 * distancia (m) del inicio queda cada parada. La última parada es siempre el
 * final del trayecto (terminal).
 */
function prepararTrayecto(t) {
  const v = t.vertices;
  if (v.length < 2) throw new Error(`El trayecto ${t.id} no tiene vértices suficientes`);

  const acum = new Float64Array(v.length);
  for (let k = 1; k < v.length; k++) {
    acum[k] = acum[k - 1] + distanciaMetros(v[k - 1].lat, v[k - 1].lon, v[k].lat, v[k].lon);
  }
  const largo = acum[v.length - 1];

  // Cada parada se ubica en el vértice más cercano del trazado.
  const crudas = t.paradas.map((p) => {
    let mejor = 0;
    let mejorDist = Infinity;
    for (let k = 0; k < v.length; k++) {
      const d = distanciaMetros(p.lat, p.lon, v[k].lat, v[k].lon);
      if (d < mejorDist) { mejorDist = d; mejor = k; }
    }
    return acum[mejor];
  });
  crudas.sort((a, b) => a - b);
  const paradasM = crudas.filter((m, k) => k === 0 || m > crudas[k - 1] + 1);
  if (paradasM.length === 0 || paradasM[paradasM.length - 1] < largo - 1) paradasM.push(largo);

  return { id: t.id, vertices: v, acum, largo, paradasM };
}

/**
 * Circuito de prueba (--circular 1): pasa por el centro de cada zona de
 * congestión y vuelve al punto de partida. Sirve solo para probar una ruta
 * circular, porque las tres líneas reales del SITU son lineales.
 */
function circuitoDePrueba() {
  const puntos = ZONAS_CONGESTION.map((z) => ({ lat: z.area.lat, lon: z.area.lon }));
  return {
    id: 'C1',
    tipo: 'circular',
    trayectos: {
      ida: { id: 'C1_Circuito', vertices: [...puntos, puntos[0]], paradas: puntos },
    },
  };
}

/** Lista de trayectos de una ruta: doble si es lineal, circular si es un circuito. */
function construirLista(tipo, cantidad) {
  const lista = tipo === 'circular' ? new ListaCircular() : new ListaDoble();
  for (let k = 0; k < cantidad; k++) lista.agregarAlFinal(k); // el nodoId es el índice del trayecto
  return lista;
}

const RUTAS = CIRCULAR > 0 ? [...LISTA_RUTAS_SITU, circuitoDePrueba()] : LISTA_RUTAS_SITU;

/**
 * Rutas con sus trayectos. Lineal: [0] = ida, [1] = retorno, en lista doble.
 * Circular: [0] = circuito, en lista circular.
 */
const LINEAS = RUTAS.map((l) => {
  const tipo = l.tipo === 'circular' ? 'circular' : 'lineal';
  const trayectos = tipo === 'circular'
    ? [prepararTrayecto(l.trayectos.ida)]
    : [prepararTrayecto(l.trayectos.ida), prepararTrayecto(l.trayectos.retorno)];
  return { id: l.id, tipo, trayectos, lista: construirLista(tipo, trayectos.length) };
});
for (const l of LINEAS) {
  console.log(
    `Línea ${l.id} (${l.tipo}): ` +
      l.trayectos.map((t) => `${t.id} ${Math.round(t.largo)} m, ${t.paradasM.length} paradas`).join(' | '),
  );
}

// --- Estado de cada unidad en arreglos tipados -------------------------------
const lat = new Float64Array(UNIDADES);
const lng = new Float64Array(UNIDADES);
const velocidad = new Float64Array(UNIDADES);
const posM = new Float64Array(UNIDADES);        // metros recorridos en el trayecto actual
const esperaS = new Float64Array(UNIDADES);     // segundos restantes de parada
const lineaIdx = new Uint8Array(UNIDADES);      // posición de su ruta en LINEAS
const nodoRuta = new Array(UNIDADES);           // nodo actual en la lista de trayectos de su ruta
const dirLista = new Int8Array(UNIDADES);       // 1 = hacia adelante, -1 = hacia atrás (solo rutas lineales)
const proxParada = new Uint16Array(UNIDADES);   // índice de la siguiente parada
const zonaNombre = new Array(UNIDADES).fill(null); // zona de congestión actual, o null
const semaforoS = new Float64Array(UNIDADES);   // segundos que le quedan detenida en un semáforo
const semaforoUsado = new Uint8Array(UNIDADES); // 1 si ya se detuvo en esta zona
const detenido = new Uint8Array(UNIDADES);      // 1 mientras está detenida

/** Trayecto que recorre la unidad i en este momento. */
function trayectoDe(i) {
  return LINEAS[lineaIdx[i]].trayectos[nodoRuta[i].nodoId];
}

/**
 * Pasa la unidad i al siguiente trayecto de su ruta, según el tipo de lista:
 * lineal (lista doble) invierte el sentido en el extremo; circular (lista
 * circular) vuelve al primer nodo después del último.
 */
function avanzarTrayecto(i) {
  const antes = trayectoDe(i).id;
  if (LINEAS[lineaIdx[i]].tipo === 'circular') {
    nodoRuta[i] = ListaCircular.avanzar(nodoRuta[i]);
  } else {
    let siguiente = ListaDoble.avanzar(nodoRuta[i], dirLista[i]);
    if (siguiente === null) {                // llegó a un extremo: invierte el sentido
      dirLista[i] = -dirLista[i];
      siguiente = ListaDoble.avanzar(nodoRuta[i], dirLista[i]);
    }
    nodoRuta[i] = siguiente;
  }
  if (DEPURAR >= 2) console.log(`[cambio] unidad ${i + 1}: ${antes} -> ${trayectoDe(i).id}`);
}

/** Índice del último vértice cuya distancia acumulada es <= m. */
function segmentoEn(acum, m) {
  let lo = 0;
  let hi = acum.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (acum[mid] <= m) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/** Índice de la primera parada que queda por delante de la distancia m. */
function primeraParadaDespues(t, m) {
  const k = t.paradasM.findIndex((p) => p > m + 1);
  return k === -1 ? t.paradasM.length - 1 : k;
}

/** Interpola la posición de la unidad i sobre el trazado de su trayecto. */
function ubicar(i) {
  const t = trayectoDe(i);
  const k = segmentoEn(t.acum, posM[i]);
  const largoSegmento = t.acum[k + 1] - t.acum[k];
  const f = largoSegmento > 0 ? Math.min((posM[i] - t.acum[k]) / largoSegmento, 1) : 0;
  const a = t.vertices[k];
  const b = t.vertices[k + 1];
  lat[i] = a.lat + (b.lat - a.lat) * f;
  lng[i] = a.lon + (b.lon - a.lon) * f;
}

// Posición inicial aleatoria sobre la ruta asignada.
for (let i = 0; i < UNIDADES; i++) {
  lineaIdx[i] = i % LINEAS.length;
  const lista = LINEAS[lineaIdx[i]].lista;
  nodoRuta[i] = Math.random() < 0.5 ? lista.cabeza : lista.cola;
  dirLista[i] = nodoRuta[i] === lista.cola && lista.cola !== lista.cabeza ? -1 : 1;
  const t = trayectoDe(i);
  posM[i] = Math.random() * t.largo;
  proxParada[i] = primeraParadaDespues(t, posM[i]);
  ubicar(i);
}

/** Mueve la unidad i durante dt segundos: avanza hasta su siguiente parada. */
function mover(i, dt, ahora) {
  const zona = zonaEn(lat[i], lng[i], HORA >= 0 ? HORA : ahora);
  zonaNombre[i] = zona ? zona.id : null; // el contrato pide el identificador de la zona, no su nombre
  if (!zona) semaforoUsado[i] = 0;

  if (semaforoS[i] > 0) {
    semaforoS[i] -= dt;
    velocidad[i] = 0;
    detenido[i] = 1;
    return;
  }
  if (esperaS[i] > 0) {
    esperaS[i] -= dt;
    velocidad[i] = 0;
    detenido[i] = 1;
    return;
  }
  if (zona && !semaforoUsado[i] && Math.random() < SEMAFORO.probPorSegundo * dt) {
    semaforoUsado[i] = 1;
    semaforoS[i] = SEMAFORO.minS + Math.random() * (SEMAFORO.maxS - SEMAFORO.minS);
    velocidad[i] = 0;
    detenido[i] = 1;
    return;
  }
  detenido[i] = 0;

  const t = trayectoDe(i);
  const ruido = 0.85 + Math.random() * 0.3;
  const factor = zona ? zona.factorVelocidad : 1;
  velocidad[i] = Math.min(VELOCIDAD_MAXIMA, VELOCIDAD_LIBRE * ruido * factor);
  posM[i] += (velocidad[i] / 3.6) * dt;

  const destinoM = t.paradasM[proxParada[i]];
  if (posM[i] >= destinoM) {
    posM[i] = destinoM; // se detiene exactamente en la parada
    esperaS[i] = PARADA_MIN + Math.random() * (PARADA_MAX - PARADA_MIN);
    if (proxParada[i] >= t.paradasM.length - 1) {
      // Terminal: la lista de la ruta decide el siguiente trayecto
      // (lineal: el otro trayecto o invierte; circular: vuelve al primero).
      avanzarTrayecto(i);
      posM[i] = 0;
      proxParada[i] = primeraParadaDespues(trayectoDe(i), 0);
    } else {
      proxParada[i]++;
    }
  }
  ubicar(i);
}

/** Trama defectuosa de uno de cuatro tipos, para probar la validación. */
function tramaInvalida(i) {
  switch (Math.floor(Math.random() * 4)) {
    case 0: return { unidadId: i + 1, lat: lat[i] };
    case 1: return { unidadId: i + 1, lat: 999, lng: lng[i], velocidad: 30, ts: Date.now() };
    case 2: return { unidadId: i + 1, lat: lat[i], lng: lng[i], velocidad: -10, ts: Date.now() };
    default: return 'trama-corrupta';
  }
}

// --- Envío -------------------------------------------------------------------
const socket = io(URL, { query: { rol: 'simulador' } });
let validas = 0;
let invalidas = 0;

socket.once('connect', () => {
  console.log(`Simulador conectado a ${URL}: ${UNIDADES} unidades × ${HZ} Hz = ${UNIDADES * HZ} tramas/s`);
  const periodoMs = 1000 / HZ;

  const temporizador = setInterval(() => {
    const ahora = Date.now();
    for (let i = 0; i < UNIDADES; i++) {
      mover(i, periodoMs / 1000, ahora);
      if (DEPURAR > 0 && i === 0) {
        console.log(
          `[unidad 1] ${trayectoDe(i).id} · ` +
            `lat=${lat[i].toFixed(5)} lng=${lng[i].toFixed(5)} · ${velocidad[i].toFixed(1)} km/h · ` +
            `avance ${Math.round(posM[i])}/${Math.round(trayectoDe(i).largo)} m · ` +
            `espera ${Math.max(0, esperaS[i]).toFixed(0)} s` +
            (zonaNombre[i] ? ` · zona: ${zonaNombre[i]}` : ''),
        );
      }
      if (PROPORCION_INVALIDAS > 0 && Math.random() < PROPORCION_INVALIDAS) {
        socket.emit('telemetria', tramaInvalida(i));
        invalidas++;
        continue;
      }
        socket.emit('telemetria', {
        unidadId: i + 1,
        trayectoId: trayectoDe(i).id,
        rutaId: RUTA_ID_CONTRATO[LINEAS[lineaIdx[i]].id] ?? 0,
        lat: lat[i],
        lng: lng[i],
        velocidad: Number(velocidad[i].toFixed(1)),
        detenido: detenido[i] === 1,
        zona: zonaNombre[i],
        ts: ahora,
      });
      validas++;
    }
    const resumenZonas = ZONAS_CONGESTION.map((zona) => {
  let unidades = 0;
  let velocidadTotal = 0;
  let detenidasTotal = 0;

  for (let i = 0; i < UNIDADES; i++) {
    if (zonaNombre[i] !== zona.id) continue;

    unidades++;
    velocidadTotal += velocidad[i];

    if (detenido[i] === 1) {
      detenidasTotal++;
    }
  }

  if (unidades === 0) return null;

  const velocidadPromedio = velocidadTotal / unidades;
  const proporcionDetenidas = detenidasTotal / unidades;

  let intensidad = 'baja';

  if (velocidadPromedio <= VELOCIDAD_LIBRE * 0.35 || proporcionDetenidas >= 0.5) {
    intensidad = 'alta';
  } else if (velocidadPromedio <= VELOCIDAD_LIBRE * 0.55 || proporcionDetenidas >= 0.25) {
    intensidad = 'media';
  }

  return {
    id: zona.id,
    unidades,
    velocidadPromedio: Number(velocidadPromedio.toFixed(1)),
    detenidas: detenidasTotal,
    intensidad
  };
}).filter(Boolean);

socket.emit('zonas', resumenZonas);
  }, periodoMs);

  if (DURACION_S > 0) {
    setTimeout(() => {
      clearInterval(temporizador);
      setTimeout(() => {
        console.log(`Fin: ${validas} tramas válidas y ${invalidas} inválidas enviadas`);
        socket.disconnect();
      }, 500);
    }, DURACION_S * 1000);
  }
});

// Con rutas reales fijas ya no se aplican los recorridos propuestos por el servidor.
let avisoRutasMostrado = false;
socket.on('rutas', () => {
  if (avisoRutasMostrado) return;
  avisoRutasMostrado = true;
  console.warn('Aviso: el simulador usa rutas reales fijas y ignora el evento "rutas".');
});