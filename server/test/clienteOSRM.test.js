/**
 * Pruebas del cliente de OSRM (RUT-3).
 *
 * Se ejecutan sin internet: `fetchFn` se reemplaza por una función falsa que
 * devuelve una respuesta de OSRM guardada en `datos/respuestaOSRM.json`
 * y registra cada llamada para verificar la caché.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ClienteOSRM, convertirRespuesta } from '../src/rutas/clienteOSRM.js';

const respuestaOSRM = JSON.parse(
  readFileSync(new URL('./datos/respuestaOSRM.json', import.meta.url), 'utf8'),
);

/** Paradas en el formato del proyecto ({ lat, lng }). */
const paradas = [
  { lat: -3.996, lng: -79.2014 },
  { lat: -4.001, lng: -79.204 },
  { lat: -4.006, lng: -79.199 },
];

/**
 * Crea una función de red falsa.
 * @param {object} [opciones]
 * @param {object}  [opciones.cuerpo]   JSON que devuelve la respuesta.
 * @param {number}  [opciones.estado]   Código HTTP de la respuesta.
 * @param {Error}   [opciones.error]    Si se indica, la petición falla con este error.
 * @returns {Function & {llamadas: string[]}}
 */
function crearFetchFalso({ cuerpo = respuestaOSRM, estado = 200, error = null } = {}) {
  const fetchFalso = async (url) => {
    fetchFalso.llamadas.push(url);
    if (error) throw error;
    return { ok: estado >= 200 && estado < 300, status: estado, json: async () => structuredClone(cuerpo) };
  };
  fetchFalso.llamadas = [];
  return fetchFalso;
}

// --- Conversión de coordenadas -------------------------------------------

test('la URL envía las paradas en orden lng,lat separadas por ";"', () => {
  const cliente = new ClienteOSRM({ urlBase: 'http://osrm.local', fetchFn: crearFetchFalso() });
  const url = cliente.construirUrl(paradas, false);
  assert.equal(
    url,
    'http://osrm.local/route/v1/driving/-79.2014,-3.996;-79.204,-4.001;-79.199,-4.006'
      + '?overview=full&geometries=geojson&alternatives=false',
  );
});

test('convertirRespuesta pasa la geometría de [lng, lat] a { lat, lng }', () => {
  const { principal } = convertirRespuesta(respuestaOSRM);
  const original = respuestaOSRM.routes[0].geometry.coordinates;
  assert.equal(principal.coordenadas.length, original.length);
  assert.deepEqual(principal.coordenadas[0], { lat: -3.996, lng: -79.2014 });
  principal.coordenadas.forEach((punto, i) => {
    assert.deepEqual(punto, { lat: original[i][1], lng: original[i][0] });
  });
});

test('convertirRespuesta copia distancia, duración y un tramo por par de paradas', () => {
  const { principal } = convertirRespuesta(respuestaOSRM);
  assert.equal(principal.distanciaM, 1406.3);
  assert.equal(principal.duracionS, 159.9);
  assert.equal(principal.tramos.length, paradas.length - 1);
  assert.deepEqual(principal.tramos[0], { distanciaM: 620.4, duracionS: 71.3 });
});

test('la primera ruta es la principal y el resto son alternativas', () => {
  const { principal, alternativas } = convertirRespuesta(respuestaOSRM);
  assert.equal(principal.distanciaM, respuestaOSRM.routes[0].distance);
  assert.equal(alternativas.length, 1);
  assert.equal(alternativas[0].distanciaM, respuestaOSRM.routes[1].distance);
});

test('obtenerRuta devuelve la ruta convertida', async () => {
  const cliente = new ClienteOSRM({ fetchFn: crearFetchFalso() });
  const ruta = await cliente.obtenerRuta(paradas);
  assert.deepEqual(ruta, convertirRespuesta(respuestaOSRM));
});

// --- Caché ---------------------------------------------------------------

test('pedir la misma ruta dos veces consulta a OSRM una sola vez', async () => {
  const fetchFalso = crearFetchFalso();
  const cliente = new ClienteOSRM({ fetchFn: fetchFalso });
  const primera = await cliente.obtenerRuta(paradas);
  const segunda = await cliente.obtenerRuta(paradas);
  assert.equal(fetchFalso.llamadas.length, 1);
  assert.equal(segunda, primera);
});

test('paradas distintas o alternativas distintas generan otra consulta', async () => {
  const fetchFalso = crearFetchFalso();
  const cliente = new ClienteOSRM({ fetchFn: fetchFalso });
  await cliente.obtenerRuta(paradas);
  await cliente.obtenerRuta(paradas, { alternativas: true });
  await cliente.obtenerRuta(paradas.slice(0, 2));
  assert.equal(fetchFalso.llamadas.length, 3);
  assert.equal(cliente.cache.size, 3);
});

test('una respuesta con error no se guarda en la caché', async () => {
  const fetchFalso = crearFetchFalso({ estado: 503 });
  const cliente = new ClienteOSRM({ fetchFn: fetchFalso });
  await assert.rejects(cliente.obtenerRuta(paradas));
  await assert.rejects(cliente.obtenerRuta(paradas));
  assert.equal(fetchFalso.llamadas.length, 2);
  assert.equal(cliente.cache.size, 0);
});

// --- Errores -------------------------------------------------------------

test('rechaza menos de dos paradas sin consultar a OSRM', async () => {
  const fetchFalso = crearFetchFalso();
  const cliente = new ClienteOSRM({ fetchFn: fetchFalso });
  await assert.rejects(cliente.obtenerRuta([paradas[0]]), /al menos dos paradas/);
  await assert.rejects(cliente.obtenerRuta([]), /al menos dos paradas/);
  await assert.rejects(cliente.obtenerRuta(null), /al menos dos paradas/);
  assert.equal(fetchFalso.llamadas.length, 0);
});

test('rechaza paradas con coordenadas inválidas', async () => {
  const cliente = new ClienteOSRM({ fetchFn: crearFetchFalso() });
  await assert.rejects(
    cliente.obtenerRuta([paradas[0], { lat: '-4.0', lng: -79.2 }]),
    /coordenadas inválidas/,
  );
  await assert.rejects(cliente.obtenerRuta([paradas[0], { lat: NaN, lng: -79.2 }]), /coordenadas inválidas/);
  await assert.rejects(cliente.obtenerRuta([paradas[0], null]), /coordenadas inválidas/);
});

test('informa cuando OSRM no responde (sin red o tiempo agotado)', async () => {
  const cliente = new ClienteOSRM({ fetchFn: crearFetchFalso({ error: new Error('sin conexión') }) });
  await assert.rejects(cliente.obtenerRuta(paradas), /OSRM no respondió: sin conexión/);
});

test('informa el código HTTP cuando la respuesta no es exitosa', async () => {
  const cliente = new ClienteOSRM({ fetchFn: crearFetchFalso({ estado: 429 }) });
  await assert.rejects(cliente.obtenerRuta(paradas), /estado HTTP 429/);
});

test('informa cuando OSRM no encuentra ruta', async () => {
  const cuerpo = { code: 'NoRoute', message: 'Impossible route between points', routes: [] };
  const cliente = new ClienteOSRM({ fetchFn: crearFetchFalso({ cuerpo }) });
  await assert.rejects(cliente.obtenerRuta(paradas), /no encontró ruta \(code: NoRoute\)/);
  assert.throws(() => convertirRespuesta(null), /code: desconocido/);
});
