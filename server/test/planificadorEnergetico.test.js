// Pruebas del planificador energetico (APE 08). Ejecutar: npm test (desde server/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlanificadorEnergetico } from '../src/heap/planificadorEnergetico.js';

function cargar(planificador, consumos) {
    consumos.forEach((consumoWh, i) => planificador.agregar({ id: `T-${i}`, consumoWh }));
}

test('planificador vacio no despacha nada', () => {
    const p = new PlanificadorEnergetico();
    assert.equal(p.estaVacio(), true);
    assert.equal(p.siguiente(), undefined);
    assert.equal(p.despachar(), undefined);
});

test('despacha de menor a mayor consumo', () => {
    const p = new PlanificadorEnergetico();
    cargar(p, [42.5, 17.3, 88.1, 5.9, 63.0, 12.4, 29.7]);
    assert.equal(p.siguiente().consumoWh, 5.9);
    const orden = [];
    while (!p.estaVacio()) orden.push(p.despachar().consumoWh);
    assert.deepEqual(orden, [5.9, 12.4, 17.3, 29.7, 42.5, 63.0, 88.1]);
});

test('con el mismo consumo sale primero la que llego antes', () => {
    const p = new PlanificadorEnergetico();
    p.agregar({ id: 'A', consumoWh: 10 });
    p.agregar({ id: 'B', consumoWh: 10 });
    p.agregar({ id: 'C', consumoWh: 10 });
    assert.deepEqual([p.despachar().id, p.despachar().id, p.despachar().id], ['A', 'B', 'C']);
});

test('coincide con ordenar el lote completo (2000 tareas aleatorias)', () => {
    const p = new PlanificadorEnergetico();
    const consumos = Array.from({ length: 2000 }, () => Math.round(Math.random() * 10000) / 100);
    cargar(p, consumos);
    const esperado = [...consumos].sort((a, b) => a - b);
    const obtenido = [];
    while (!p.estaVacio()) obtenido.push(p.despachar().consumoWh);
    assert.deepEqual(obtenido, esperado);
});

test('despacharConPresupuesto se detiene cuando la siguiente tarea no cabe', () => {
    const p = new PlanificadorEnergetico();
    cargar(p, [30, 5, 20, 10]);
    const { despachadas, consumoTotalWh } = p.despacharConPresupuesto(40);
    assert.deepEqual(despachadas.map(t => t.consumoWh), [5, 10, 20]);
    assert.equal(consumoTotalWh, 35);
    assert.equal(p.tamano(), 1);
    assert.equal(p.siguiente().consumoWh, 30);
});

test('rechaza tareas y presupuestos invalidos', () => {
    const p = new PlanificadorEnergetico();
    assert.throws(() => p.agregar(null), TypeError);
    assert.throws(() => p.agregar({ id: 'X', consumoWh: -1 }), RangeError);
    assert.throws(() => p.agregar({ id: 'X', consumoWh: 'mucho' }), RangeError);
    assert.throws(() => p.despacharConPresupuesto(-5), RangeError);
});
