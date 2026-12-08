/**
 * Pruebas de la división de rutas de OSRM en tramos (RUT-4).
 *
 * Usan la respuesta real de OSRM guardada para las paradas P-23, P-26 y P-24
 * de la línea L2 (ida); no necesitan internet.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { convertirRespuesta } from '../src/rutas/clienteOSRM.js';
import {
  paradasDeTrayecto, dividirEnTramos, construirRedDesdeOSRM, crearEstructuras,
} from '../src/rutas/tramosOSRM.js';

const respuestaOSRM = JSON.parse(
  readFileSync(new URL('./datos/respuestaOSRM.json', import.meta.url), 'utf8'),
);
const { principal: ruta } = convertirRespuesta(respuestaOSRM);

const paradas = [
  { id: 'P-23', lat: -4.0326314, lng: -79.2019948 },
  { id: 'P-26', lat: -4.0305861, lng: -79.2025536 },
  { id: 'P-24', lat: -4.028734, lng: -79.2027443 },
];

/** Línea de prueba con la ruta guardada. */
const lineaL2 = { id: 0, nombre: 'Línea 2', color: '#E63946', paradas, ruta };

// --- paradasDeTrayecto ---------------------------------------------------

test('paradasDeTrayecto cambia lon por lng', () => {
  const trayecto = { paradas: [{ id: 'P-23', nombre: 'Parada 1', lat: -4.03, lon: -79.2 }] };
  assert.deepEqual(paradasDeTrayecto(trayecto), [{ id: 'P-23', lat: -4.03, lng: -79.2 }]);
});

// --- dividirEnTramos -----------------------------------------------------

test('genera un tramo por cada par de paradas consecutivas', () => {
  const tramos = dividirEnTramos(ruta, paradas);
  assert.equal(tramos.length, paradas.length - 1);
  assert.deepEqual(tramos.map((t) => [t.a, t.b]), [['P-23', 'P-26'], ['P-26', 'P-24']]);
});

test('cada tramo conserva la distancia (en km) y la duración de OSRM', () => {
  const tramos = dividirEnTramos(ruta, paradas);
  tramos.forEach((t, i) => {
    assert.equal(t.km, ruta.tramos[i].distanciaM / 1000);
    assert.equal(t.duracionLibreS, ruta.tramos[i].duracionS);
  });
});

test('los trazados de los tramos son continuos y cubren toda la geometría', () => {
  const tramos = dividirEnTramos(ruta, paradas);
  assert.deepEqual(tramos[0].coordenadas[0], ruta.coordenadas[0]);
  assert.deepEqual(tramos.at(-1).coordenadas.at(-1), ruta.coordenadas.at(-1));
  for (let i = 0; i + 1 < tramos.length; i++) {
    assert.deepEqual(tramos[i].coordenadas.at(-1), tramos[i + 1].coordenadas[0]);
  }
  // Cada corte comparte un punto con el tramo siguiente.
  const puntos = tramos.reduce((suma, t) => suma + t.coordenadas.length, 0) - (tramos.length - 1);
  assert.equal(puntos, ruta.coordenadas.length);
});

test('el corte entre tramos queda cerca de la parada intermedia', () => {
  const [primero] = dividirEnTramos(ruta, paradas);
  const corte = primero.coordenadas.at(-1);
  // 0,0005° ≈ 55 m
  assert.ok(Math.abs(corte.lat - paradas[1].lat) < 0.0005, `latitud del corte: ${corte.lat}`);
  assert.ok(Math.abs(corte.lng - paradas[1].lng) < 0.0005, `longitud del corte: ${corte.lng}`);
});

test('la ruta que pasa dos veces por el mismo lugar se divide en orden', () => {
  // Ida y vuelta por la misma calle: A → B → A.
  const A = { lat: 0, lng: 0 }, B = { lat: 0, lng: 0.001 };
  const ida = { coordenadas: [A, { lat: 0, lng: 0.0005 }, B, { lat: 0, lng: 0.0005 }, A],
    distanciaM: 222.4, duracionS: 40, tramos: [{ distanciaM: 111.2, duracionS: 20 }, { distanciaM: 111.2, duracionS: 20 }] };
  const tramos = dividirEnTramos(ida, [{ id: 'A' }, { id: 'B' }, { id: 'A2' }]);
  assert.deepEqual(tramos[0].coordenadas, [A, { lat: 0, lng: 0.0005 }, B]);
  assert.deepEqual(tramos[1].coordenadas, [B, { lat: 0, lng: 0.0005 }, A]);
});

test('rechaza una ruta cuyo número de tramos no coincide con las paradas', () => {
  assert.throws(() => dividirEnTramos(ruta, paradas.slice(0, 2)), /2 tramos para 2 paradas/);
});

// --- construirRedDesdeOSRM ----------------------------------------------

test('la red tiene un nodo por parada y la línea en orden', () => {
  const red = construirRedDesdeOSRM([lineaL2]);
  assert.deepEqual(red.nodos.map((n) => n.id), ['P-23', 'P-26', 'P-24']);
  assert.equal(red.tramos.length, 2);
  assert.deepEqual(red.lineas[0].nodos, ['P-23', 'P-26', 'P-24']);
});

test('las paradas y tramos compartidos entre líneas se agregan una sola vez', () => {
  const otraLinea = { ...lineaL2, id: 1, nombre: 'Otra línea' };
  const red = construirRedDesdeOSRM([lineaL2, otraLinea]);
  assert.equal(red.nodos.length, 3);
  assert.equal(red.tramos.length, 2);
  assert.equal(red.lineas.length, 2);
});

// --- Grafo y AcumuladorTramos -------------------------------------------

test('la red se carga en el Grafo con los mismos ids de tramo', () => {
  const red = construirRedDesdeOSRM([lineaL2]);
  const { grafo } = crearEstructuras(red);
  assert.equal(grafo.numNodos, 3);
  assert.equal(grafo.numTramos, 2);
  red.tramos.forEach((t) => assert.equal(grafo.buscarTramo(t.a, t.b), t.id));
  assert.equal(grafo.buscarTramo('P-24', 'P-23'), -1);
});

test('el acumulador tiene un espacio por tramo y registra pasadas', () => {
  const red = construirRedDesdeOSRM([lineaL2]);
  const { grafo, acumulador } = crearEstructuras(red);
  assert.equal(acumulador.pasadas.length, grafo.numTramos);

  const id = grafo.buscarTramo('P-23', 'P-26');
  acumulador.registrarPasada(id, 60, 10);
  acumulador.registrarPasada(id, 40, 0);
  assert.equal(acumulador.tiempoPromedio(id), 50);
  assert.equal(acumulador.detenidoPromedio(id), 5);
  assert.equal(acumulador.tieneDatos(grafo.buscarTramo('P-26', 'P-24')), false);
});
