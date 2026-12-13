import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grafo } from '../src/rutas/grafo.js';
import { AcumuladorTramos } from '../src/rutas/acumuladorTramos.js';
import { construirLineas } from '../src/rutas/lineas.js';
import { SeguimientoFlota } from '../src/flota/seguimientoFlota.js';
import { AsignadorTramos } from '../src/flota/asignadorTramos.js';

/** Línea recta de tres nodos separados ≈ 111 m (0,001° de latitud). */
function escenario() {
  const g = new Grafo();
  [0, 1, 2].forEach((i) => g.agregarNodo(i, -4 + i * 0.001, -79.2));
  for (const [a, b] of [[0, 1], [1, 2]]) { g.agregarTramo(a, b, 0.111); g.agregarTramo(b, a, 0.111); }
  const lineas = construirLineas(g, [{ id: 0, nombre: 'L', color: '#000', nodos: [0, 1, 2], paradas: [0, 2] }]);
  const acc = new AcumuladorTramos(g.numTramos);
  const flota = new SeguimientoFlota(g, lineas, acc, { maxUnidades: 10, umbralLlegadaM: 20 });
  return { g, acc, flota };
}

test('registra el tiempo de un tramo recorrido de nodo a nodo', () => {
  const { g, acc, flota } = escenario();
  let ts = 1_000_000;
  // La primera trama solo ubica la unidad; el tramo 0 → 1 se descarta porque
  // no se sabe desde dónde partió. El tramo 1 → 2 se mide completo.
  const trayecto = [[-4, 0], [-3.9995, 10], [-3.999, 10], [-3.9985, 10], [-3.998, 0]];
  for (const [la, v] of trayecto) { flota.procesar(1, la, -79.2, v, ts); ts += 10_000; }

  const t12 = g.buscarTramo(1, 2);
  assert.equal(acc.pasadas[t12], 1);
  assert.equal(acc.tiempoTotal[t12], 20);
  assert.equal(acc.pasadas[g.buscarTramo(0, 1)], 0);
});

test('ignora unidades fuera del rango configurado', () => {
  const { flota } = escenario();
  assert.equal(flota.procesar(99, -4, -79.2, 0, 1), false);
});

test('reiniciarLinea vuelve a ubicar las unidades con la siguiente trama', () => {
  const { flota } = escenario();
  flota.procesar(1, -4, -79.2, 0, 1000);
  assert.equal(flota.unidadesActivas, 1);
  assert.equal(flota.reiniciarLinea(0), 1);
  assert.equal(flota.unidadesActivas, 0);
  assert.equal(flota.linea[0], -1);
  // La siguiente trama la ubica de nuevo en el nodo más cercano (nodo 2).
  flota.procesar(1, -3.998, -79.2, 0, 2000);
  assert.equal(flota.unidadesActivas, 1);
  assert.equal(flota.nodoOrigen[0].nodoId, 2);
});

test('con asignador, guarda el tramo actual de cada bus en su ruta real (RUT-6)', () => {
  const { g, acc } = escenario();
  const lineas = construirLineas(g, [{ id: 0, nombre: 'L', color: '#000', nodos: [0, 1, 2], paradas: [0, 2] }]);
  const p = (lat) => ({ lat, lng: -79.2 });
  const redReal = {
    tramos: [
      { id: 0, a: 'P-1', b: 'P-2', km: 0.111, coordenadas: [p(-4), p(-3.999)] },
      { id: 1, a: 'P-2', b: 'P-3', km: 0.111, coordenadas: [p(-3.999), p(-3.998)] },
    ],
    lineas: [{ id: 0, nombre: 'L2_Ida', nodos: ['P-1', 'P-2', 'P-3'] }],
  };
  const asignador = new AsignadorTramos(redReal, { maxUnidades: 10 });
  const flota = new SeguimientoFlota(g, lineas, acc, { maxUnidades: 10, umbralLlegadaM: 20 }, asignador);

  flota.procesar(1, -3.9995, -79.2, 10, 1000, 1, 'L2_Ida');
  flota.procesar(2, -3.9985, -79.2, 10, 1000, 1, 'L2_Ida');
  assert.equal(flota.tramoActual(1).b, 'P-2');
  assert.equal(flota.tramoActual(2).a, 'P-2');
  // El bus 1 avanza y pasa al tramo siguiente.
  flota.procesar(1, -3.9984, -79.2, 10, 2000, 1, 'L2_Ida');
  assert.equal(flota.tramoActual(1).tramoId, 1);
  // Sin trayecto no se asigna tramo.
  flota.procesar(3, -3.9995, -79.2, 10, 1000, 1);
  assert.equal(flota.tramoActual(3), null);
});

test('sin asignador, tramoActual devuelve null y la flota funciona igual', () => {
  const { flota } = escenario();
  flota.procesar(1, -4, -79.2, 0, 1000, 1, 'L2_Ida');
  assert.equal(flota.tramoActual(1), null);
  assert.equal(flota.unidadesActivas, 1);
});
