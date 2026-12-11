import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pila } from '../src/escenarios/pila.js';

test('pila vacía: estado inicial, tamano 0 y peek devuelve null', () => {
  const p = new Pila();
  assert.equal(p.estaVacia(), true);
  assert.equal(p.tamano, 0);
  assert.equal(p.peek(), null);
  assert.deepEqual(p.aArreglo(), []);
});

test('pop en pila vacía devuelve null y mantiene tamano en 0', () => {
  const p = new Pila();
  assert.equal(p.pop(), null);
  assert.equal(p.pop(), null);
  assert.equal(p.tamano, 0);
  assert.equal(p.estaVacia(), true);
});

test('respeta el orden estricto LIFO (el último que entra es el primero que sale)', () => {
  const p = new Pila();
  ['escenario-1', 'escenario-2', 'escenario-3'].forEach((v) => p.push(v));

  assert.equal(p.estaVacia(), false);
  assert.equal(p.tamano, 3);
  assert.equal(p.peek(), 'escenario-3');

  assert.equal(p.pop(), 'escenario-3');
  assert.equal(p.tamano, 2);
  assert.equal(p.peek(), 'escenario-2');

  assert.equal(p.pop(), 'escenario-2');
  assert.equal(p.pop(), 'escenario-1');
  assert.equal(p.estaVacia(), true);
  assert.equal(p.tamano, 0);
  assert.equal(p.pop(), null);
});

test('soporta operaciones intercaladas de push, peek y pop con objetos de comando', () => {
  const p = new Pila();
  const cmd1 = { lineaId: 0, descripcion: 'Cambio A' };
  const cmd2 = { lineaId: 1, descripcion: 'Cambio B' };
  const cmd3 = { lineaId: 2, descripcion: 'Cambio C' };

  p.push(cmd1);
  p.push(cmd2);
  assert.deepEqual(p.pop(), cmd2);

  p.push(cmd3);
  assert.equal(p.tamano, 2);
  assert.deepEqual(p.peek(), cmd3);
  assert.deepEqual(p.aArreglo(), [cmd3, cmd1]);
  assert.deepEqual(p.pop(), cmd3);
  assert.deepEqual(p.pop(), cmd1);
  assert.equal(p.estaVacia(), true);
});

test('vaciar() limpia toda la pila y permite reutilizarla después', () => {
  const p = new Pila();
  [10, 20, 30, 40].forEach((v) => p.push(v));
  assert.equal(p.tamano, 4);

  p.vaciar();
  assert.equal(p.tamano, 0);
  assert.equal(p.estaVacia(), true);
  assert.equal(p.peek(), null);
  assert.equal(p.pop(), null);

  // Reutilización posterior
  p.push(99);
  assert.equal(p.tamano, 1);
  assert.equal(p.peek(), 99);
  assert.equal(p.pop(), 99);
});