import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construirRedLoja, paradasDeRecorrido } from '../../shared/redLoja.js';
import { Grafo } from '../src/rutas/grafo.js';
import { construirLinea, construirLineas } from '../src/rutas/lineas.js';
import { AcumuladorTramos } from '../src/rutas/acumuladorTramos.js';
import { EvaluadorRutas } from '../src/rutas/evaluadorRutas.js';
import { GestorEscenarios } from '../src/escenarios/gestorEscenarios.js';

/**
 * Simula el registro de eventos de escenarios del servidor (ESC-4)
 * sobre una instancia real de la red de Loja.
 */
function crearEntornoEventos() {
  const red = construirRedLoja();
  const grafo = Grafo.desdeRed(red);
  const lineas = construirLineas(grafo, red.lineas);
  const acumulador = new AcumuladorTramos(grafo.numTramos);
  const evaluador = new EvaluadorRutas(grafo, acumulador, { congest: 1, distancia: 1 });

  const emitidosDashboard = [];
  const emitidosSimulador = [];

  function cambiarRuta(i, nodos) {
    const paradas = paradasDeRecorrido(nodos);
    lineas[i].ruta = construirLinea(grafo, { ...red.lineas[i], nodos, paradas }).ruta;
    emitidosSimulador.push({ evento: 'rutas', payload: { lineaId: i, nodos, paradas } });
  }

  const escenarios = new GestorEscenarios(cambiarRuta);
  const handlers = new Map();
  const socketFalso = {
    on: (evento, fn) => handlers.set(evento, fn),
    emit: (evento, payload) => emitidosDashboard.push({ evento, payload }),
  };

  function accionEscenario(accion) {
    const resultado = accion();
    if (resultado === null) {
      socketFalso.emit('escenarios:error', 'No hay cambios para esta acción.');
      return;
    }
    const estadoActual = escenarios.estado();
    emitidosDashboard.push({ evento: 'escenarios', payload: estadoActual });
    emitidosDashboard.push({ evento: 'escenarioActual', payload: estadoActual });
  }

  const aplicarPorLinea = (payload) => accionEscenario(() => {
    const lineaId = typeof payload === 'object' && payload !== null ? payload.lineaId : payload;
    const i = lineas.findIndex((l) => l.id === lineaId);
    if (i < 0) throw new Error(`Línea inexistente: ${lineaId}`);
    const vigente = lineas[i].ruta.aArreglo();
    // Generamos una ruta alternativa válida (invertida) para simular una propuesta
    const propuesta = [...vigente].reverse();
    return escenarios.aplicar(i, vigente, propuesta, `${lineas[i].nombre}: escenario prueba`);
  });

  socketFalso.on('escenarios:aplicar', aplicarPorLinea);
  socketFalso.on('cambiarEscenario', aplicarPorLinea);
  socketFalso.on('escenarios:deshacer', () => accionEscenario(() => escenarios.deshacer()));
  socketFalso.on('deshacer', () => accionEscenario(() => escenarios.deshacer()));
  socketFalso.on('escenarios:rehacer', () => accionEscenario(() => escenarios.rehacer()));
  socketFalso.on('rehacer', () => accionEscenario(() => escenarios.rehacer()));

  return { lineas, handlers, emitidosDashboard, emitidosSimulador, escenarios };
}

test('ESC-4: cambiarEscenario aplica la ruta, notifica al simulador y emite escenarioActual', () => {
  const { lineas, handlers, emitidosDashboard, emitidosSimulador } = crearEntornoEventos();
  const linea0 = lineas[0];
  const rutaOriginal = linea0.ruta.aArreglo();

  // Disparamos el evento cambiarEscenario pedido en ESC-4
  handlers.get('cambiarEscenario')({ lineaId: linea0.id });

  // 1. La ruta en el servidor cambió
  assert.deepEqual(linea0.ruta.aArreglo(), [...rutaOriginal].reverse());
  // 2. El simulador recibió el nuevo recorrido
  assert.equal(emitidosSimulador.at(-1).evento, 'rutas');
  // 3. El dashboard recibió escenarioActual con puedeDeshacer = true
  const ultimoActual = emitidosDashboard.filter((e) => e.evento === 'escenarioActual').at(-1);
  assert.ok(ultimoActual);
  assert.equal(ultimoActual.payload.puedeDeshacer, true);
  assert.equal(ultimoActual.payload.puedeRehacer, false);
});

test('ESC-4: deshacer y rehacer alternan el recorrido y emiten escenarioActual', () => {
  const { lineas, handlers, emitidosDashboard } = crearEntornoEventos();
  const linea0 = lineas[0];
  const rutaOriginal = linea0.ruta.aArreglo();

  handlers.get('cambiarEscenario')(linea0.id);
  assert.deepEqual(linea0.ruta.aArreglo(), [...rutaOriginal].reverse());

  // Deshacer restaura la ruta original
  handlers.get('deshacer')();
  assert.deepEqual(linea0.ruta.aArreglo(), rutaOriginal);
  let ultimoActual = emitidosDashboard.filter((e) => e.evento === 'escenarioActual').at(-1);
  assert.equal(ultimoActual.payload.puedeDeshacer, false);
  assert.equal(ultimoActual.payload.puedeRehacer, true);

  // Rehacer vuelve a aplicar el escenario
  handlers.get('rehacer')();
  assert.deepEqual(linea0.ruta.aArreglo(), [...rutaOriginal].reverse());
  ultimoActual = emitidosDashboard.filter((e) => e.evento === 'escenarioActual').at(-1);
  assert.equal(ultimoActual.payload.puedeDeshacer, true);
  assert.equal(ultimoActual.payload.puedeRehacer, false);
});