import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redDesdeTrayectos } from '../src/rutas/redDesdeTrayectos.js';
import { AcumuladorTramos } from '../src/rutas/acumuladorTramos.js';
import { EvaluadorRutas } from '../src/rutas/evaluadorRutas.js';
import { LISTA_RUTAS_SITU } from '../../shared/rutasSitu.js';

const factores = { consumoLporKm: 0.5, consumoRalentiLporH: 6, factorKgCO2porL: 2, velocidadReferenciaKmh: 30 };
const v = (lat, lon) => ({ lat, lon });

test('une los vértices cercanos de dos trayectos en un solo nodo', () => {
  // Dos trayectos que se cruzan en (-4, -79.2); el segundo pasa a 5 m del cruce.
  const { grafo } = redDesdeTrayectos([
    { vertices: [v(-4.001, -79.2), v(-4, -79.2), v(-3.999, -79.2)] },
    { vertices: [v(-4, -79.201), v(-4.00004, -79.2), v(-4, -79.199)] },
  ]);
  assert.equal(grafo.numNodos, 5);
  assert.equal(grafo.numTramos, 4);
});

test('los tramos van en el sentido del trayecto (grafo dirigido)', () => {
  const { grafo } = redDesdeTrayectos([{ vertices: [v(-4, -79.2), v(-3.999, -79.2)] }]);
  assert.ok(grafo.buscarTramo(0, 1) >= 0);
  assert.equal(grafo.buscarTramo(1, 0), -1);
  assert.ok(Math.abs(grafo.tramos[0].km - 0.1112) < 0.001);
});

test('Dijkstra sobre la red real recorre la L2 ida entre su primer y su último vértice', () => {
  const trayectos = LISTA_RUTAS_SITU.flatMap((r) => Object.values(r.trayectos));
  const { grafo, nodoMasCercano } = redDesdeTrayectos(trayectos);
  const ida = trayectos.find((t) => t.id === 'L2_Ida');
  const a = nodoMasCercano(ida.vertices[0].lat, ida.vertices[0].lon);
  const b = nodoMasCercano(ida.vertices.at(-1).lat, ida.vertices.at(-1).lon);
  const ev = new EvaluadorRutas(grafo, new AcumuladorTramos(grafo.numTramos), factores);
  const camino = ev.caminoMasRapido(a.id, b.id);
  assert.ok(camino !== null);
  const km = camino.tramos.reduce((s, t) => s + grafo.tramos[t].km, 0);
  // Puede usar atajos de otras líneas, pero no ser más largo que el trayecto completo.
  assert.ok(km > 1 && km <= ida.distancia_total_m / 1000 + 0.1, `km = ${km}`);
});
