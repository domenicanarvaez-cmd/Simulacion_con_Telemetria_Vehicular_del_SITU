import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ListaCircular } from '../../shared/listaCircular.js';
import { ListaDoble } from '../../shared/listaDoble.js';

test('lista circular vacía: tamaño 0, siguiente null y recorrer no falla', () => {
  const lc = new ListaCircular();
  assert.equal(lc.tamaño(), 0);
  assert.equal(lc.cabeza, null);
  assert.equal(lc.cola, null);
  assert.equal(lc.siguiente(lc.cabeza), null);

  const visitados = [];
  lc.recorrer((n) => visitados.push(n.nodoId));
  assert.deepEqual(visitados, []);
});

test('lista circular con un solo nodo apunta a sí mismo', () => {
  const lc = new ListaCircular();
  const unico = lc.insertar(100);
  assert.equal(lc.tamaño(), 1);
  assert.equal(lc.cabeza, unico);
  assert.equal(lc.cola, unico);
  assert.equal(lc.siguiente(unico), unico);
});

test('el último nodo apunta al primero y siguiente() da la vuelta continua', () => {
  const lc = new ListaCircular();
  const n1 = lc.insertar(10);
  const n2 = lc.insertar(20);
  const n3 = lc.insertar(30);

  assert.equal(lc.tamaño(), 3);
  assert.equal(lc.cola.siguiente, lc.cabeza);
  assert.equal(lc.siguiente(n1), n2);
  assert.equal(lc.siguiente(n2), n3);
  assert.equal(lc.siguiente(n3), n1); // Vuelta completa al primero
});

test('recorrer() ejecuta una vuelta completa o múltiples vueltas sin bucle infinito', () => {
  const lc = new ListaCircular();
  [1, 2, 3, 4].forEach((id) => lc.insertar(id));

  assert.deepEqual(lc.aArreglo(), [1, 2, 3, 4]);

  const dosVueltas = [];
  lc.recorrer((nodo) => dosVueltas.push(nodo.nodoId), 2);
  assert.deepEqual(dosVueltas, [1, 2, 3, 4, 1, 2, 3, 4]);
});

test('comparación: ListaDoble se detiene en extremos (ida/vuelta) y ListaCircular cierra el ciclo', () => {
  const lineal = new ListaDoble();
  const circular = new ListaCircular();
  [10, 20, 30].forEach((id) => {
    lineal.agregarAlFinal(id);
    circular.insertar(id);
  });

  // En ruta lineal, avanzar más allá de la cola devuelve null (requiere invertir sentido)
  assert.equal(ListaDoble.avanzar(lineal.cola, 1), null);
  assert.equal(ListaDoble.avanzar(lineal.cola, -1).nodoId, 20);

  // En ruta circular, avanzar desde la cola regresa directamente a la cabeza
  assert.equal(circular.siguiente(circular.cola).nodoId, 10);
});