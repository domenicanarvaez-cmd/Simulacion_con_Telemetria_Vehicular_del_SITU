import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GestorEscenarios } from '../src/escenarios/GestorEscenarios.js';

/** Gestor con un registro en memoria de los recorridos aplicados por línea. */
function crear() {
  const rutas = { 0: [1, 2, 3] };
  const gestor = new GestorEscenarios((linea, nodos) => { rutas[linea] = nodos; }, () => 1000);
  return { rutas, gestor };
}

test('aplicar cambia la ruta y habilita deshacer', () => {
  const { rutas, gestor } = crear();
  gestor.aplicar(0, [1, 2, 3], [1, 4, 3], 'propuesta');
  assert.deepEqual(rutas[0], [1, 4, 3]);
  const e = gestor.estado();
  assert.equal(e.puedeDeshacer, true);
  assert.equal(e.puedeRehacer, false);
  assert.deepEqual(e.historial, [{ lineaId: 0, descripcion: 'propuesta', ts: 1000 }]);
});

test('deshacer restaura la ruta anterior y rehacer la vuelve a aplicar', () => {
  const { rutas, gestor } = crear();
  gestor.aplicar(0, [1, 2, 3], [1, 4, 3], 'propuesta');
  gestor.deshacer();
  assert.deepEqual(rutas[0], [1, 2, 3]);
  assert.equal(gestor.estado().puedeRehacer, true);
  gestor.rehacer();
  assert.deepEqual(rutas[0], [1, 4, 3]);
  assert.equal(gestor.estado().puedeRehacer, false);
});

test('deshace varios cambios en orden inverso', () => {
  const { rutas, gestor } = crear();
  gestor.aplicar(0, [1, 2, 3], [1, 4, 3], 'primero');
  gestor.aplicar(0, [1, 4, 3], [1, 5, 3], 'segundo');
  assert.equal(gestor.deshacer().descripcion, 'segundo');
  assert.deepEqual(rutas[0], [1, 4, 3]);
  assert.equal(gestor.deshacer().descripcion, 'primero');
  assert.deepEqual(rutas[0], [1, 2, 3]);
  assert.equal(gestor.deshacer(), null);
});

test('un cambio nuevo descarta lo que se podía rehacer', () => {
  const { gestor } = crear();
  gestor.aplicar(0, [1, 2, 3], [1, 4, 3], 'primero');
  gestor.deshacer();
  gestor.aplicar(0, [1, 2, 3], [1, 5, 3], 'otro');
  assert.equal(gestor.estado().puedeRehacer, false);
  assert.equal(gestor.rehacer(), null);
});

test('guarda copias de los recorridos', () => {
  const { rutas, gestor } = crear();
  const nuevo = [1, 4, 3];
  gestor.aplicar(0, [1, 2, 3], nuevo, 'propuesta');
  nuevo.push(99);
  gestor.deshacer();
  gestor.rehacer();
  assert.deepEqual(rutas[0], [1, 4, 3]);
});

// --- Pruebas de escenarios completos (ESC-2 #43) ---

test('escenario guarda rutasActivas, zonasActivas, numeroBuses y horaSimulada', () => {
  const base = {
    rutasActivas: ['L2', 'L7'],
    zonasActivas: ['centro-historico'],
    numeroBuses: 120,
    horaSimulada: 7.5,
  };
  let aplicado = null;
  const gestor = new GestorEscenarios((esc) => { aplicado = esc; }, () => 2000, base);

  const horaPico = {
    rutasActivas: ['L2', 'L7', 'L10'],
    zonasActivas: ['centro-historico', 'terminal-terrestre', 'sector-la-argelia'],
    numeroBuses: 234,
    horaSimulada: 12.5,
  };

  gestor.aplicarEscenario(horaPico, 'Escenario hora pico mediodía');
  assert.deepEqual(aplicado, horaPico);
  assert.deepEqual(gestor.escenarioActual, horaPico);
  assert.equal(gestor.pilaDeshacer.tamano, 1);
  assert.equal(gestor.pilaRehacer.estaVacia(), true);
});

test('secuencia completa aplicar -> deshacer -> rehacer con escenarios completos', () => {
  const escInicial = {
    rutasActivas: ['L2'],
    zonasActivas: [],
    numeroBuses: 80,
    horaSimulada: 6,
  };
  const escTarde = {
    rutasActivas: ['L2', 'L7', 'L10'],
    zonasActivas: ['centro-historico', 'redondel-soldado'],
    numeroBuses: 234,
    horaSimulada: 18,
  };

  let estadoSimulacion = escInicial;
  const gestor = new GestorEscenarios((esc) => { estadoSimulacion = esc; }, () => 3000, escInicial);

  // 1. Aplicar
  gestor.aplicarEscenario(escTarde, 'Hora pico tarde');
  assert.deepEqual(estadoSimulacion, escTarde);
  assert.equal(gestor.pilaDeshacer.tamano, 1);
  assert.equal(gestor.pilaRehacer.tamano, 0);

  // 2. Deshacer (saca de pilaDeshacer y lo pone en pilaRehacer)
  gestor.deshacer();
  assert.deepEqual(estadoSimulacion, escInicial);
  assert.equal(gestor.pilaDeshacer.tamano, 0);
  assert.equal(gestor.pilaRehacer.tamano, 1);

  // 3. Rehacer (saca de pilaRehacer y lo devuelve a pilaDeshacer)
  gestor.rehacer();
  assert.deepEqual(estadoSimulacion, escTarde);
  assert.equal(gestor.pilaDeshacer.tamano, 1);
  assert.equal(gestor.pilaRehacer.tamano, 0);
});

test('aplicar un escenario nuevo vacía la pila de rehacer y protege contra mutaciones', () => {
  const esc1 = { rutasActivas: ['L2'], zonasActivas: [], numeroBuses: 50, horaSimulada: 5 };
  const esc2 = { rutasActivas: ['L2', 'L7'], zonasActivas: ['centro-historico'], numeroBuses: 150, horaSimulada: 8 };
  const esc3 = { rutasActivas: ['L10'], zonasActivas: ['sector-la-argelia'], numeroBuses: 200, horaSimulada: 13 };

  const gestor = new GestorEscenarios(() => {}, () => 4000, esc1);
  gestor.aplicarEscenario(esc2, 'Escenario 2');
  gestor.deshacer();
  assert.equal(gestor.pilaRehacer.tamano, 1);

  // Mutar el objeto original después de aplicarlo no altera el historial guardado
  esc3.rutasActivas.push('MUTADA');
  const limpio = { rutasActivas: ['L10'], zonasActivas: ['sector-la-argelia'], numeroBuses: 200, horaSimulada: 13 };
  gestor.aplicarEscenario(limpio, 'Escenario 3');
  limpio.rutasActivas.push('OTRA_MUTACION');

  assert.equal(gestor.pilaRehacer.estaVacia(), true);
  assert.deepEqual(gestor.escenarioActual.rutasActivas, ['L10']);
});
