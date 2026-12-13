import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grafo } from '../src/rutas/grafo.js';
import { AcumuladorTramos } from '../src/rutas/acumuladorTramos.js';
import { EvaluadorRutas } from '../src/rutas/evaluadorRutas.js';

// Factores redondos para que las cuentas se puedan hacer a mano:
// factor_km = 0,5 L/km × 2 kg/L = 1 kg/km; factor_ralentí = 6 L/h ÷ 60 × 2 kg/L = 0,2 kg/min.
const factores = { consumoLporKm: 0.5, consumoRalentiLporH: 6, factorKgCO2porL: 2, velocidadReferenciaKmh: 30 };

/** Ruta "L2_Ida" con paradas P-1 → P-2 → P-3, con ids de texto como en RUT-4. */
function escenario() {
  const g = new Grafo();
  g.agregarNodo('P-1', -4, -79.2);
  g.agregarNodo('P-2', -3.99, -79.2);
  g.agregarNodo('P-3', -3.98, -79.2);
  const t12 = g.agregarTramo('P-1', 'P-2', 2, 240);
  const t23 = g.agregarTramo('P-2', 'P-3', 3, 360);
  const acc = new AcumuladorTramos(g.numTramos);
  return { g, acc, t12, t23, ev: new EvaluadorRutas(g, acc, factores) };
}

test('emisiones de un tramo: km × factor_km + minutos detenido × factor_ralentí', () => {
  const { acc, t12, ev } = escenario();
  // Dos pasadas con 60 s y 180 s detenido → promedio 120 s = 2 min.
  acc.registrarPasada(t12, 300, 60);
  acc.registrarPasada(t12, 400, 180);
  const e = ev.emisionesTramo(t12);
  assert.equal(e.a, 'P-1');
  assert.equal(e.pasadas, 2);
  assert.equal(e.minutosDetenido, 2);
  // 2 km × 1 + 2 min × 0,2 = 2,4 kg por pasada; 2 pasadas = 4,8 kg.
  assert.ok(Math.abs(e.kgCO2 - 2.4) < 1e-9);
  assert.ok(Math.abs(e.kgCO2Total - 4.8) < 1e-9);
});

test('un tramo sin telemetría solo cuenta los km', () => {
  const { t23, ev } = escenario();
  const e = ev.emisionesTramo(t23);
  assert.equal(e.pasadas, 0);
  assert.equal(e.kgCO2, 3);
  assert.equal(e.kgCO2Total, 0);
});

test('emisiones de una ruta: suma de sus tramos', () => {
  const { acc, t12, t23, ev } = escenario();
  acc.registrarPasada(t12, 300, 60); // 2 km + 1 min → 2,2 kg
  acc.registrarPasada(t23, 400, 0); //  3 km + 0 min → 3 kg
  const r = ev.emisionesRuta(['P-1', 'P-2', 'P-3']);
  assert.equal(r.km, 5);
  assert.equal(r.tramos.length, 2);
  assert.ok(Math.abs(r.kgCO2 - 5.2) < 1e-9);
  assert.ok(Math.abs(r.kgCO2Total - 5.2) < 1e-9);
});

test('emisionesPorTramo devuelve un resultado por cada tramo de la red', () => {
  const { g, ev } = escenario();
  assert.equal(ev.emisionesPorTramo().length, g.numTramos);
});
