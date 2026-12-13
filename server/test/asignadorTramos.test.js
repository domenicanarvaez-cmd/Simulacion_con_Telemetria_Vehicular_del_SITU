import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsignadorTramos } from '../src/flota/asignadorTramos.js';
import { distanciaPuntoSegmento } from '../../shared/geo.js';

/**
 * Red de prueba con la forma que entrega RUT-4: una línea recta hacia el norte
 * con 3 paradas (P-1, P-2, P-3) separadas 0,001° de latitud (≈ 111 m).
 * El tramo P-2 → P-3 tiene un punto intermedio en su trazado.
 */
function red() {
  const p = (lat) => ({ lat, lng: -79.2 });
  return {
    tramos: [
      { id: 0, a: 'P-1', b: 'P-2', km: 0.111, coordenadas: [p(-4), p(-3.999)] },
      { id: 1, a: 'P-2', b: 'P-3', km: 0.111, coordenadas: [p(-3.999), p(-3.9985), p(-3.998)] },
      // Trayecto de retorno: tramos propios, sin depender de un tramo inverso.
      { id: 2, a: 'P-3', b: 'P-1', km: 0.222, coordenadas: [{ lat: -3.998, lng: -79.199 }, { lat: -4, lng: -79.199 }] },
    ],
    lineas: [
      { id: 0, nombre: 'L2_Ida', nodos: ['P-1', 'P-2', 'P-3'] },
      { id: 1, nombre: 'L2_Retorno', nodos: ['P-3', 'P-1'] },
    ],
  };
}

test('distanciaPuntoSegmento: punto al lado del segmento y fuera de sus extremos', () => {
  const a = { lat: -4, lng: -79.2 }, b = { lat: -3.999, lng: -79.2 };
  const medio = distanciaPuntoSegmento(-3.9995, -79.2001, a, b);
  assert.ok(Math.abs(medio.distanciaM - 11.1) < 0.5, `esperaba ≈ 11 m, salió ${medio.distanciaM}`);
  assert.ok(Math.abs(medio.t - 0.5) < 0.01);
  // Más allá de B: la distancia se mide hasta B y t queda en 1.
  const despues = distanciaPuntoSegmento(-3.998, -79.2, a, b);
  assert.equal(despues.t, 1);
  assert.ok(Math.abs(despues.distanciaM - 111.2) < 0.5);
});

test('asigna el tramo más cercano en la primera trama', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  const r = asig.asignar(1, 'L2_Ida', -3.9988, -79.2001);
  assert.equal(r.tramoId, 1);
  assert.equal(r.a, 'P-2');
  assert.equal(r.b, 'P-3');
  assert.ok(r.distanciaM < 15);
  assert.ok(r.avance > 0.1 && r.avance < 0.3);
  assert.equal(r.fueraDeRuta, false);
});

test('marca fueraDeRuta cuando el bus está lejos de todos los tramos', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  // ≈ 111 m al norte de la última parada (P-3).
  const r = asig.asignar(1, 'L2_Ida', -3.997, -79.2);
  assert.equal(r.tramoId, 1);
  assert.equal(r.fueraDeRuta, true);
});

test('acepta la línea por nombre sin importar mayúsculas, por id o por índice', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  assert.equal(asig.asignar(1, 'l2_ida', -3.9995, -79.2).tramoId, 0);
  assert.equal(asig.asignar(2, 0, -3.9995, -79.2).tramoId, 0);
  assert.equal(asig.asignar(3, 'L2_RETORNO', -3.9995, -79.199).tramoId, 2);
});

test('sigue al bus de un tramo al siguiente mientras avanza', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  const vistos = [-3.9998, -3.9993, -3.9989, -3.9984].map((lat) => asig.asignar(1, 'L2_Ida', lat, -79.2).tramoId);
  assert.deepEqual(vistos, [0, 0, 1, 1]);
});

test('el mismo punto da un tramo distinto según el trayecto (ida o retorno)', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  assert.equal(asig.asignar(1, 'L2_Ida', -3.9995, -79.1995).tramoId, 0);
  assert.equal(asig.asignar(2, 'L2_Retorno', -3.9995, -79.1995).tramoId, 2);
});

test('si el bus salta lejos vuelve a buscar en toda la línea', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  asig.asignar(1, 'L2_Ida', -3.9985, -79.2); // tramo 1
  // Salto de señal hasta el inicio de la línea: el tramo 0 no está en la ventana rápida.
  assert.equal(asig.asignar(1, 'L2_Ida', -3.9999, -79.2).tramoId, 0);
});

test('devuelve null para unidades fuera de rango o líneas que no existen', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  assert.equal(asig.asignar(0, 'L2_Ida', -4, -79.2), null);
  assert.equal(asig.asignar(6, 'L2_Ida', -4, -79.2), null);
  assert.equal(asig.asignar(1, 'L99_Ida', -4, -79.2), null);
  assert.equal(asig.tramoDe(1), null);
});

test('unidadesPorTramo cuenta los buses de cada tramo', () => {
  const asig = new AsignadorTramos(red(), { maxUnidades: 5 });
  asig.asignar(1, 'L2_Ida', -3.9995, -79.2);
  asig.asignar(2, 'L2_Ida', -3.9996, -79.2);
  asig.asignar(3, 'L2_Ida', -3.9985, -79.2);
  assert.deepEqual([...asig.unidadesPorTramo()], [2, 1, 0]);
});
