/**
 * Pruebas de la detección de tramos congestionados (RUT-5).
 *
 * El tiempo sin tráfico de cada tramo sale de la respuesta real de OSRM
 * guardada (paradas P-23, P-26 y P-24 de la L2); el tiempo real se simula
 * registrando pasadas en el AcumuladorTramos.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { convertirRespuesta } from '../src/rutas/clienteOSRM.js';
import { construirRedDesdeOSRM, crearEstructuras } from '../src/rutas/tramosOSRM.js';
import { Grafo } from '../src/rutas/grafo.js';
import { AcumuladorTramos } from '../src/rutas/acumuladorTramos.js';
import { EvaluadorRutas } from '../src/rutas/evaluadorRutas.js';

const factores = { consumoLporKm: 0.4, consumoRalentiLporH: 2.5, factorKgCO2porL: 2.68, velocidadReferenciaKmh: 30 };
const congestion = { umbralIndice: 1.5, pasadasMinimas: 3 };

const respuestaOSRM = JSON.parse(
  readFileSync(new URL('./datos/respuestaOSRM.json', import.meta.url), 'utf8'),
);
const { principal: ruta } = convertirRespuesta(respuestaOSRM);
const paradas = [
  { id: 'P-23', lat: -4.0326314, lng: -79.2019948 },
  { id: 'P-26', lat: -4.0305861, lng: -79.2025536 },
  { id: 'P-24', lat: -4.028734, lng: -79.2027443 },
];

/** Grafo de la L2 con su acumulador vacío y el evaluador. */
function prepararL2() {
  const red = construirRedDesdeOSRM([{ id: 0, nombre: 'Línea 2', color: '#E63946', paradas, ruta }]);
  const { grafo, acumulador } = crearEstructuras(red);
  const evaluador = new EvaluadorRutas(grafo, acumulador, factores, congestion);
  return { grafo, acumulador, evaluador };
}

/** Registra `n` pasadas iguales en un tramo. */
function registrar(acumulador, id, segundos, n = 3) {
  for (let i = 0; i < n; i++) acumulador.registrarPasada(id, segundos, 0);
}

/**
 * Red en línea recta 0 → 1 → 2 → … con tramos de 1 km y 120 s sin tráfico.
 * @param {number[]} segundosReales  Tiempo real de cada tramo.
 * @param {number[]} [pasadas]       Pasadas registradas por tramo (3 por defecto).
 */
function redRecta(segundosReales, pasadas = []) {
  const g = new Grafo();
  for (let i = 0; i <= segundosReales.length; i++) g.agregarNodo(i, 0, i * 0.01);
  for (let i = 0; i < segundosReales.length; i++) g.agregarTramo(i, i + 1, 1, 120);
  const acc = new AcumuladorTramos(g.numTramos);
  segundosReales.forEach((s, i) => registrar(acc, i, s, pasadas[i] ?? 3));
  return new EvaluadorRutas(g, acc, factores, congestion);
}

// --- Tiempo esperado (OSRM) ----------------------------------------------

test('el grafo guarda la duración sin tráfico que dio OSRM', () => {
  const { grafo } = prepararL2();
  grafo.tramos.forEach((t, i) => assert.equal(t.duracionLibreS, ruta.tramos[i].duracionS));
});

test('tiempoLibreTramo usa OSRM y, si no hay dato, la velocidad de referencia', () => {
  const { grafo, evaluador } = prepararL2();
  const id = grafo.buscarTramo('P-23', 'P-26');
  assert.equal(evaluador.tiempoLibreTramo(id), ruta.tramos[0].duracionS);

  const g = new Grafo();
  g.agregarNodo(0, 0, 0);
  g.agregarNodo(1, 0, 0.01);
  g.agregarTramo(0, 1, 1);
  const ev = new EvaluadorRutas(g, new AcumuladorTramos(1), factores, congestion);
  // 1 km a 30 km/h = 120 s
  assert.equal(ev.tiempoLibreTramo(0), 120);
});

// --- Comparación con la telemetría --------------------------------------

test('el índice es tiempo real / tiempo sin tráfico', () => {
  const { grafo, acumulador, evaluador } = prepararL2();
  const id = grafo.buscarTramo('P-23', 'P-26');
  const libre = ruta.tramos[0].duracionS;
  registrar(acumulador, id, libre * 2);
  const tramo = evaluador.evaluarTramo(id);
  assert.ok(Math.abs(tramo.segundosReal - libre * 2) < 1e-9);
  assert.ok(Math.abs(tramo.indice - 2) < 1e-9);
  assert.equal(tramo.pasadas, 3);
});

test('marca congestionado el tramo que supera el umbral', () => {
  const { grafo, acumulador, evaluador } = prepararL2();
  const lento = grafo.buscarTramo('P-23', 'P-26');
  const normal = grafo.buscarTramo('P-26', 'P-24');
  registrar(acumulador, lento, ruta.tramos[0].duracionS * 1.6);
  registrar(acumulador, normal, ruta.tramos[1].duracionS * 1.1);
  assert.equal(evaluador.evaluarTramo(lento).congestionado, true);
  assert.equal(evaluador.evaluarTramo(normal).congestionado, false);
});

test('un tramo justo en el umbral cuenta como congestionado', () => {
  const ev = redRecta([180]);
  assert.equal(ev.evaluarTramo(0).indice, 1.5);
  assert.equal(ev.evaluarTramo(0).congestionado, true);
});

test('con menos pasadas que el mínimo el tramo no se evalúa', () => {
  const { grafo, acumulador, evaluador } = prepararL2();
  const id = grafo.buscarTramo('P-23', 'P-26');
  registrar(acumulador, id, 1000, 2);
  const tramo = evaluador.evaluarTramo(id);
  assert.ok(Number.isNaN(tramo.indice));
  assert.equal(tramo.congestionado, false);
});

test('evaluarTramos devuelve un resultado por tramo', () => {
  const { grafo, evaluador } = prepararL2();
  const tramos = evaluador.evaluarTramos();
  assert.equal(tramos.length, grafo.numTramos);
  assert.deepEqual(tramos.map((t) => [t.a, t.b]), [['P-23', 'P-26'], ['P-26', 'P-24']]);
});

// --- Ranking de tramos más lentos ---------------------------------------

test('ordena los tramos de más lento a menos lento', () => {
  // Índices: 1, 3, 1.5, 2.5, 1.25
  const ev = redRecta([120, 360, 180, 300, 150]);
  assert.deepEqual(ev.tramosMasLentos(3).map((t) => t.id), [1, 3, 2]);
});

test('el ranking no incluye tramos sin pasadas suficientes', () => {
  // El tramo 2 sería el más lento, pero tiene una sola pasada.
  const ev = redRecta([360, 240, 9999], [3, 3, 1]);
  assert.deepEqual(ev.tramosMasLentos(5).map((t) => t.id), [0, 1]);
});

test('k mayor que los tramos devuelve todos; k = 0 devuelve una lista vacía', () => {
  const ev = redRecta([200, 130]);
  assert.equal(ev.tramosMasLentos(10).length, 2);
  assert.deepEqual(ev.tramosMasLentos(0), []);
});

test('sin telemetría el ranking está vacío', () => {
  const { evaluador } = prepararL2();
  assert.deepEqual(evaluador.tramosMasLentos(5), []);
});
