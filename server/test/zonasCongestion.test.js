import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZONAS_CONGESTION, zonaEn } from '../../shared/zonasCongestion.js';

test('existen al menos 4 zonas definidas con su estructura completa', () => {
  assert.ok(ZONAS_CONGESTION.length >= 4);
  for (const z of ZONAS_CONGESTION) {
    assert.ok(typeof z.id === 'string' && z.id.length > 0);
    assert.ok(typeof z.nombre === 'string' && z.nombre.length > 0);
    assert.ok(typeof z.area.lat === 'number');
    assert.ok(typeof z.area.lon === 'number');
    assert.ok(z.area.radioM > 0);
    assert.ok(z.factorVelocidad > 0 && z.factorVelocidad < 1);
    assert.ok(Array.isArray(z.horarios) && z.horarios.length > 0);
  }
});

test('detecta zona de congestión cuando la posición y hora pico coinciden', () => {
  // Centro Histórico (-3.9965, -79.2015) a las 08:00 (hora pico 7-9)
  const zona = zonaEn(-3.9965, -79.2015, 8);
  assert.notEqual(zona, null);
  assert.equal(zona.id, 'centro-historico');
  assert.equal(zona.factorVelocidad, 0.4);
});

test('devuelve null en la misma ubicación fuera de horario pico', () => {
  // Centro Histórico a las 03:00 de la madrugada o 15:30 de la tarde
  assert.equal(zonaEn(-3.9965, -79.2015, 3), null);
  assert.equal(zonaEn(-3.9965, -79.2015, 15.5), null);
});

test('devuelve null en hora pico si la unidad está fuera del radio', () => {
  // Coordenada alejada en hora pico (08:00)
  assert.equal(zonaEn(-3.9500, -79.2500, 8), null);
});

test('acepta objeto Date y timestamp en milisegundos además de hora numérica', () => {
  const fechaPico = new Date(2026, 11, 6, 18, 0, 0); // 18:00 local
  const zonaPorDate = zonaEn(-3.9965, -79.2015, fechaPico);
  const zonaPorTs = zonaEn(-3.9965, -79.2015, fechaPico.getTime());

  assert.equal(zonaPorDate?.id, 'centro-historico');
  assert.equal(zonaPorTs?.id, 'centro-historico');
});