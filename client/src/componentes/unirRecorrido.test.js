import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanciaMetros, unirRecorrido } from './unirRecorrido.js';

// A esta latitud, 0.001° de longitud son unos 111 m.
const METROS_POR_MILESIMA = distanciaMetros([-4, -79.2], [-4, -79.201]);

function desplazarLng(punto, metros) {
  const milesimas = metros / METROS_POR_MILESIMA;
  return [punto[0], punto[1] + milesimas * 0.001];
}

test('une dos tramos separados por menos de una cuadra, aunque el segundo venga invertido', () => {
  const primero = [[-4, -79.2], desplazarLng([-4, -79.2], 400)];
  const fin = primero[1];
  const segundo = [
    desplazarLng(fin, 420),
    desplazarLng(fin, 20)
  ];

  const unidos = unirRecorrido([primero, segundo]);

  assert.equal(unidos.length, 1);
  assert.equal(unidos[0][0][1], primero[0][1]);
  assert.equal(unidos[0][unidos[0].length - 1][1], segundo[0][1]);
});

test('no inventa calle entre tramos que quedan a kilómetros', () => {
  const oeste = [[-4, -79.2], desplazarLng([-4, -79.2], 500)];
  const este = [desplazarLng([-4, -79.2], 3000), desplazarLng([-4, -79.2], 3500)];

  const unidos = unirRecorrido([oeste, este]);
  const extremos = (camino) => [camino[0], camino[camino.length - 1]];
  const brecha = Math.min(
    ...extremos(unidos[0]).flatMap(a => extremos(unidos[1]).map(b => distanciaMetros(a, b)))
  );

  assert.equal(unidos.length, 2);
  assert.ok(brecha > 1000);
});

test('descarta el recorte corto cuando ya hay un recorrido real', () => {
  const recorrido = [[-4, -79.2], desplazarLng([-4, -79.2], 800)];
  const recorte = [desplazarLng([-4, -79.2], 5000), desplazarLng([-4, -79.2], 5015)];

  const unidos = unirRecorrido([recorrido, recorte]);

  assert.equal(unidos.length, 1);
  assert.equal(unidos[0].length, 2);
});

test('conserva un único tramo corto si es todo el recorrido', () => {
  const corto = [[-4, -79.2], desplazarLng([-4, -79.2], 30)];

  assert.equal(unirRecorrido([corto]).length, 1);
  assert.deepEqual(unirRecorrido([]), []);
});
