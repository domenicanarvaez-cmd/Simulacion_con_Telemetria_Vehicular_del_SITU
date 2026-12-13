import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimarRecorrido, recomendarTramo, recomendarRuta } from '../src/rutas/rutaMenorEmision.js';

// Factores redondos: factor_km = 0,5 × 2 = 1 kg/km; factor_ralentí = 6 ÷ 60 × 2 = 0,2 kg/min.
const factores = { consumoLporKm: 0.5, consumoRalentiLporH: 6, factorKgCO2porL: 2 };

/** Zona de congestión de prueba: todo lo que está al norte de -3.995 va al 50 % de velocidad. */
const zonaEn = (lat) => (lat > -3.995 ? { factorVelocidad: 0.5 } : null);
const opciones = { hora: 7.5, zonaEn, factores, minutosEnParada: 0, umbralIndice: 1.5, pausaMs: 0, congestionEvitadaMinimaM: 100 };

/** Ruta de OSRM recta de 2 puntos. */
const ruta = (lat1, lat2, distanciaM, duracionS) => ({
  coordenadas: [{ lat: lat1, lng: -79.2 }, { lat: lat2, lng: -79.2 }],
  distanciaM,
  duracionS,
  tramos: [{ distanciaM, duracionS }],
});

/** Cliente de OSRM falso: devuelve respuestas fijas y anota lo que se le pidió. */
function clienteFalso(respuestas) {
  const pedidos = [];
  return {
    pedidos,
    async obtenerRuta(paradas, { alternativas }) {
      pedidos.push({ ids: paradas.map((p) => p.id), alternativas });
      return respuestas.shift();
    },
  };
}

test('estimarRecorrido sin congestión: solo cuentan los km', () => {
  const r = estimarRecorrido(ruta(-4, -3.999, 2000, 240), opciones);
  assert.equal(r.km, 2);
  assert.equal(r.minutosDetenido, 0);
  assert.equal(r.kgCO2, 2);
  assert.equal(r.congestionado, false);
});

test('estimarRecorrido penaliza la parte que pasa por una zona congestionada', () => {
  // Todo el recorrido en zona al 50 %: tarda el doble; los 240 s extra cuentan como detenido.
  const r = estimarRecorrido(ruta(-3.99, -3.98, 2000, 240), opciones);
  assert.equal(r.minutosDetenido, 4);
  assert.equal(r.indice, 2);
  assert.equal(r.congestionado, true);
  // 2 km × 1 + 4 min × 0,2 = 2,8 kg
  assert.ok(Math.abs(r.kgCO2 - 2.8) < 1e-9);
});

test('recomendarTramo pide alternativas y elige la de menos CO₂ aunque sea más larga', async () => {
  const cliente = clienteFalso([{
    principal: ruta(-3.99, -3.98, 2000, 240), // congestionada: 2,8 kg
    alternativas: [ruta(-4.01, -4.0, 2500, 300)], // más larga pero libre: 2,5 kg
  }]);
  const r = await recomendarTramo(cliente, { id: 'P-1', lat: -3.99, lng: -79.2 }, { id: 'P-2', lat: -3.98, lng: -79.2 }, opciones);
  assert.deepEqual(cliente.pedidos, [{ ids: ['P-1', 'P-2'], alternativas: true }]);
  assert.equal(r.cambia, true);
  assert.equal(r.recomendada.km, 2.5);
  assert.ok(Math.abs(r.ahorroKgCO2 - 0.3) < 1e-9);
  assert.ok(Array.isArray(r.recomendada.coordenadas));
});

test('si ninguna alternativa emite menos, se mantiene la original', async () => {
  const cliente = clienteFalso([{ principal: ruta(-4, -3.999, 2000, 240), alternativas: [ruta(-4, -3.999, 3000, 300)] }]);
  const r = await recomendarTramo(cliente, { id: 'P-1' }, { id: 'P-2' }, opciones);
  assert.equal(r.cambia, false);
  assert.equal(r.ahorroKgCO2, 0);
  assert.equal(r.recomendada.coordenadas, undefined);
});

test('recomendarRuta suma los tramos y calcula el ahorro frente a la original', async () => {
  const cliente = clienteFalso([
    { principal: ruta(-3.99, -3.98, 2000, 240), alternativas: [ruta(-4.01, -4.0, 2500, 300)] }, // 2,8 → 2,5
    { principal: ruta(-4, -3.999, 1000, 120), alternativas: [] }, //                                1 → 1
  ]);
  const paradas = [{ id: 'P-1' }, { id: 'P-2' }, { id: 'P-3' }];
  const r = await recomendarRuta(cliente, paradas, opciones);
  assert.equal(r.tramos.length, 2);
  assert.ok(Math.abs(r.original.kgCO2 - 3.8) < 1e-9);
  assert.ok(Math.abs(r.recomendada.kgCO2 - 3.5) < 1e-9);
  assert.ok(Math.abs(r.ahorroKgCO2 - 0.3) < 1e-9);
  assert.ok(Math.abs(r.ahorroPorcentaje - (0.3 / 3.8) * 100) < 1e-9);
  assert.equal(r.tramosCongestionados, 1);
  assert.equal(r.tramosCambiados, 1);
});

test('recomendarRuta salta paradas repetidas seguidas', async () => {
  const cliente = clienteFalso([{ principal: ruta(-4, -3.999, 1000, 120), alternativas: [] }]);
  const r = await recomendarRuta(cliente, [{ id: 'P-1' }, { id: 'P-1' }, { id: 'P-2' }], opciones);
  assert.equal(r.tramos.length, 1);
  assert.equal(cliente.pedidos.length, 1);
});

test('desvío: si el tramo congestionado no tiene alternativa, prueba un camino más largo que omite paradas', async () => {
  const cliente = clienteFalso([
    { principal: ruta(-4.01, -4.0, 1000, 120), alternativas: [] }, //   P-0 → P-1 libre: 1 kg
    { principal: ruta(-3.99, -3.98, 2000, 240), alternativas: [] }, //  P-1 → P-2 congestionado: 2,8 kg
    { principal: ruta(-4.01, -4.0, 1000, 120), alternativas: [] }, //   P-2 → P-3 libre: 1 kg
    { principal: ruta(-4.01, -4.0, 3500, 420), alternativas: [] }, //   desvío P-0 → P-3 libre: 3,5 kg
  ]);
  const paradas = ['P-0', 'P-1', 'P-2', 'P-3'].map((id) => ({ id }));
  const r = await recomendarRuta(cliente, paradas, { ...opciones, paradasDespues: 2 });

  assert.deepEqual(cliente.pedidos.at(-1), { ids: ['P-0', 'P-3'], alternativas: true });
  assert.equal(r.desvios.length, 1);
  assert.deepEqual(r.desvios[0].paradasOmitidas, ['P-1', 'P-2']);
  assert.deepEqual(r.paradasOmitidas, ['P-1', 'P-2']);
  assert.ok(Math.abs(r.original.kgCO2 - 4.8) < 1e-9);
  assert.ok(Math.abs(r.recomendada.kgCO2 - 3.5) < 1e-9);
  assert.ok(Math.abs(r.ahorroKgCO2 - 1.3) < 1e-9);
  assert.equal(r.recomendada.km, 3.5);
  assert.ok(r.desvios[0].metrosCongestionadosEvitados > 1000);
});

test('desvío: se descarta si va por las mismas calles congestionadas (solo se ahorraría no parar)', async () => {
  const conParada = { ...opciones, minutosEnParada: 1 };
  const cliente = clienteFalso([
    { principal: ruta(-4.01, -4.0, 1000, 120), alternativas: [] },
    { principal: ruta(-3.99, -3.98, 2000, 240), alternativas: [] },
    { principal: ruta(-4.01, -4.0, 1000, 120), alternativas: [] },
    // Mismo largo y misma zona congestionada; emite menos solo porque hace 1 parada en vez de 3.
    { principal: { ...ruta(-3.99, -3.98, 4000, 480), coordenadas: [
      { lat: -4.01, lng: -79.2 }, { lat: -4.0, lng: -79.2 }, { lat: -3.99, lng: -79.2 }, { lat: -3.98, lng: -79.2 }, { lat: -3.97, lng: -79.2 },
    ] }, alternativas: [] },
  ]);
  const paradas = ['P-0', 'P-1', 'P-2', 'P-3'].map((id) => ({ id }));
  const r = await recomendarRuta(cliente, paradas, { ...conParada, paradasDespues: 2 });
  assert.equal(r.desvios.length, 0);
});

test('desvío: se descarta si emite más que los tramos que reemplaza', async () => {
  const cliente = clienteFalso([
    { principal: ruta(-4.01, -4.0, 1000, 120), alternativas: [] },
    { principal: ruta(-3.99, -3.98, 2000, 240), alternativas: [] },
    { principal: ruta(-4.01, -4.0, 1000, 120), alternativas: [] },
    { principal: ruta(-4.01, -4.0, 6000, 720), alternativas: [] }, // 6 kg > 4,8 kg
  ]);
  const paradas = ['P-0', 'P-1', 'P-2', 'P-3'].map((id) => ({ id }));
  const r = await recomendarRuta(cliente, paradas, { ...opciones, paradasDespues: 2 });
  assert.equal(r.desvios.length, 0);
  assert.equal(r.ahorroKgCO2, 0);
  assert.deepEqual(r.paradasOmitidas, []);
});
