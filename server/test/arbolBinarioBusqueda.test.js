
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ArbolBinarioBusqueda } from '../src/arbol/arbolBinarioBusqueda.js';
import { mergeSort } from '../src/ordenamiento/mergeSort.js';
import { quickSort } from '../src/ordenamiento/quickSort.js';
import { busquedaBinaria } from '../src/busqueda/busquedaBinaria.js';

test('inserta nodos y los encuentra por su clave', () => {
    const arbol = new ArbolBinarioBusqueda();

    arbol.insertar(40, 'A');
    arbol.insertar(20, 'B');
    arbol.insertar(60, 'C');

    assert.equal(arbol.buscar(40), 'A');
    assert.equal(arbol.buscar(20), 'B');
    assert.equal(arbol.buscar(60), 'C');
});

test('devuelve null cuando la clave no existe', () => {
    const arbol = new ArbolBinarioBusqueda();

    arbol.insertar(40, 'A');

    assert.equal(arbol.buscar(99), null);
});

test('actualiza el dato cuando se inserta una clave repetida', () => {
    const arbol = new ArbolBinarioBusqueda();

    arbol.insertar(20, 'Primero');
    arbol.insertar(20, 'Actualizado');

    assert.equal(arbol.buscar(20), 'Actualizado');
    assert.equal(arbol.enOrden().length, 1);
});

test('consulta un rango incluyendo sus extremos', () => {
    const arbol = new ArbolBinarioBusqueda();

    [40, 20, 60, 10, 30, 50, 70].forEach(
        clave => arbol.insertar(clave, clave)
    );

    assert.deepEqual(arbol.rango(20, 60), [
        20, 30, 40, 50, 60
    ]);
});

test('el recorrido inorden devuelve las claves ordenadas', () => {
    const arbol = new ArbolBinarioBusqueda();

    [40, 20, 60, 10, 30, 50, 70].forEach(
        clave => arbol.insertar(clave, clave)
    );

    assert.deepEqual(arbol.enOrden(), [
        10, 20, 30, 40, 50, 60, 70
    ]);
});

test('calcula correctamente la altura del árbol', () => {
    const arbol = new ArbolBinarioBusqueda();

    assert.equal(arbol.altura(), 0);

    [40, 20, 60, 10, 30, 50, 70].forEach(
        clave => arbol.insertar(clave, clave)
    );

    assert.equal(arbol.altura(), 3);
});

test('el árbol coexiste con MergeSort y búsqueda binaria', () => {
    const registros = [
        { id: 40, nombre: 'D' },
        { id: 10, nombre: 'A' },
        { id: 30, nombre: 'C' },
        { id: 20, nombre: 'B' }
    ];

    const comparador = (a, b) => a.id - b.id;

    const ordenados = mergeSort(registros, comparador);

    assert.deepEqual(
        ordenados.map(r => r.id),
        [10, 20, 30, 40]
    );

    const resultado = busquedaBinaria(ordenados, 30, 'id');

    assert.equal(ordenados[resultado.indice].id, 30);

    const arbol = new ArbolBinarioBusqueda();

    registros.forEach(registro => {
        arbol.insertar(registro.id, registro);
    });

    assert.deepEqual(
        arbol.enOrden().map(r => r.id),
        ordenados.map(r => r.id)
    );
});

test('QuickSort conserva su funcionamiento junto al árbol', () => {
    const registros = [
        { id: 30 },
        { id: 10 },
        { id: 20 }
    ];

    const ordenados = quickSort(
        registros.map(r => ({ ...r })),
        (a, b) => a.id - b.id
    );

    assert.deepEqual(
        ordenados.map(r => r.id),
        [10, 20, 30]
    );
});
