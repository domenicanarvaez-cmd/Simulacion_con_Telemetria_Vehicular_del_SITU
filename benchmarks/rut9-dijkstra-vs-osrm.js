/**
 * Benchmark RUT-9: Dijkstra propio (grafo + montículo mínimo) frente a OSRM.
 *
 * Parte 1. Tiempo de Dijkstra con grafos de distinto tamaño: cuadrículas
 *          sintéticas y la red real de los trayectos del SITU.
 * Parte 2. Para las mismas paradas, distancia y tiempo de respuesta de
 *          Dijkstra (red propia) y de OSRM (servidor público, por internet).
 *
 * Escribe la tabla en Markdown en benchmarks/resultados-rut9.md, lista para
 * el informe. Si OSRM no responde, esa columna queda como "sin respuesta".
 *
 * Ejecutar:  node benchmarks/rut9-dijkstra-vs-osrm.js   (o npm run bench:rut9)
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Grafo } from '../server/src/rutas/grafo.js';
import { AcumuladorTramos } from '../server/src/rutas/acumuladorTramos.js';
import { EvaluadorRutas } from '../server/src/rutas/evaluadorRutas.js';
import { ClienteOSRM } from '../server/src/rutas/clienteOSRM.js';
import { redDesdeTrayectos } from '../server/src/rutas/redDesdeTrayectos.js';
import { paradasDeTrayecto } from '../server/src/rutas/tramosOSRM.js';
import { LISTA_RUTAS_SITU } from '../shared/rutasSitu.js';

const REPETICIONES = 20;
const PAUSA_OSRM_MS = 1100; // el servidor público admite pocas peticiones por segundo
// Sin telemetría, Dijkstra usa km / velocidad de referencia: minimiza la distancia.
const factores = { consumoLporKm: 0.484, consumoRalentiLporH: 3.67, factorKgCO2porL: 2.697, velocidadReferenciaKmh: 25 };

/** Tiempo medio (ms) de `caminoMasRapido` entre dos nodos, tras un calentamiento. */
function medirDijkstra(grafo, origen, destino) {
  const ev = new EvaluadorRutas(grafo, new AcumuladorTramos(grafo.numTramos), factores);
  const camino = ev.caminoMasRapido(origen, destino); // calentamiento del compilador JIT
  const inicio = performance.now();
  for (let r = 0; r < REPETICIONES; r++) ev.caminoMasRapido(origen, destino);
  const ms = (performance.now() - inicio) / REPETICIONES;
  const km = camino ? camino.tramos.reduce((s, t) => s + grafo.tramos[t].km, 0) : NaN;
  return { ms, km };
}

/** Cuadrícula n × n con calles de 0,3 a 0,5 km en ambos sentidos. */
function cuadricula(n) {
  const g = new Grafo();
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) g.agregarNodo(f * n + c, f, c);
  const calle = (a, b) => { const km = 0.3 + Math.random() * 0.2; g.agregarTramo(a, b, km); g.agregarTramo(b, a, km); };
  for (let f = 0; f < n; f++) {
    for (let c = 0; c < n; c++) {
      if (c + 1 < n) calle(f * n + c, f * n + c + 1);
      if (f + 1 < n) calle(f * n + c, (f + 1) * n + c);
    }
  }
  return g;
}

const salida = [];
const imprimir = (linea = '') => { console.log(linea); salida.push(linea); };
const numero = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : 'sin respuesta');

// ---------------------------------------------------------------- Parte 1
const trayectos = LISTA_RUTAS_SITU.flatMap((r) => Object.values(r.trayectos)).filter((t) => t.vertices.length > 1);
const { grafo: red, nodoMasCercano } = redDesdeTrayectos(trayectos);

imprimir('## 1. Tiempo de Dijkstra según el tamaño del grafo');
imprimir();
imprimir('| Grafo | Nodos (V) | Tramos (E) | Tiempo medio (ms) |');
imprimir('|---|---|---|---|');
for (const n of [10, 30, 100, 300]) {
  const g = cuadricula(n);
  const { ms } = medirDijkstra(g, 0, n * n - 1);
  imprimir(`| Cuadrícula ${n} × ${n} | ${g.numNodos} | ${g.numTramos} | ${numero(ms, 3)} |`);
}
{
  const ida = trayectos.find((t) => t.id === 'L2_Ida');
  const a = nodoMasCercano(ida.vertices[0].lat, ida.vertices[0].lon);
  const b = nodoMasCercano(ida.vertices.at(-1).lat, ida.vertices.at(-1).lon);
  const { ms } = medirDijkstra(red, a.id, b.id);
  imprimir(`| Red real del SITU (L2 ida completa) | ${red.numNodos} | ${red.numTramos} | ${numero(ms, 3)} |`);
}

// ---------------------------------------------------------------- Parte 2
// Mismas paradas para los dos: primera → mitad y primera → última de cada trayecto.
const pares = [];
for (const t of trayectos) {
  const p = paradasDeTrayecto(t);
  if (p.length < 2) continue;
  const mitad = Math.floor(p.length / 2);
  if (mitad > 0 && mitad < p.length - 1) pares.push({ trayecto: t.id, a: p[0], b: p[mitad] });
  pares.push({ trayecto: t.id, a: p[0], b: p.at(-1) });
}

const osrm = new ClienteOSRM();
imprimir();
imprimir('## 2. Dijkstra (red propia) frente a OSRM para las mismas paradas');
imprimir();
imprimir('| Trayecto | Desde → hasta | Dijkstra (m) | OSRM (m) | Diferencia | Dijkstra (ms) | OSRM (ms) |');
imprimir('|---|---|---|---|---|---|---|');
const tiemposD = [], tiemposO = [];
for (let i = 0; i < pares.length; i++) {
  const { trayecto, a, b } = pares[i];
  const na = nodoMasCercano(a.lat, a.lng), nb = nodoMasCercano(b.lat, b.lng);
  const d = medirDijkstra(red, na.id, nb.id);
  const mD = d.km * 1000;

  let mO = NaN, msO = NaN;
  try {
    if (i > 0) await new Promise((r) => setTimeout(r, PAUSA_OSRM_MS));
    const inicio = performance.now();
    const { principal } = await osrm.obtenerRuta([a, b]);
    msO = performance.now() - inicio;
    mO = principal.distanciaM;
  } catch (error) {
    console.error(`  OSRM ${a.id} → ${b.id}: ${error.message}`);
  }
  const dif = Number.isFinite(mO) && Number.isFinite(mD) ? `${numero(((mD - mO) / mO) * 100)} %` : '—';
  if (Number.isFinite(d.ms)) tiemposD.push(d.ms);
  if (Number.isFinite(msO)) tiemposO.push(msO);
  imprimir(`| ${trayecto} | ${a.id} → ${b.id} | ${numero(mD, 0)} | ${numero(mO, 0)} | ${dif} | ${numero(d.ms, 3)} | ${numero(msO, 0)} |`);
}
const promedio = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
imprimir();
imprimir(`Tiempo promedio: Dijkstra ${numero(promedio(tiemposD), 3)} ms · OSRM ${tiemposO.length ? `${numero(promedio(tiemposO), 0)} ms (incluye la ida y vuelta por internet)` : 'sin respuesta'}.`);
imprimir(`Fecha de la medición: ${new Date().toLocaleString('es-EC')} · Node ${process.version}`);

const archivo = fileURLToPath(new URL('./resultados-rut9.md', import.meta.url));
writeFileSync(archivo, `# Resultados RUT-9: Dijkstra frente a OSRM\n\n${salida.join('\n')}\n`);
console.log(`\nTabla guardada en ${archivo}`);
