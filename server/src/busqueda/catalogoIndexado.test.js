import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CatalogoIndexado } from './catalogoIndexado.js';

async function conCatalogo(registros, opciones, prueba) {
    const carpeta = await mkdtemp(join(tmpdir(), 'catalogo-'));
    const ruta = join(carpeta, 'catalogo.dat');
    try {
        await CatalogoIndexado.construir(ruta, registros, opciones);
        const catalogo = await CatalogoIndexado.cargar(ruta);
        try { await prueba(catalogo); } finally { await catalogo.cerrar(); }
    } finally {
        await rm(carpeta, { recursive: true, force: true });
    }
}

test('encuentra registros con ids consecutivos aunque lleguen desordenados', async () => {
    const registros = Array.from({ length: 1000 }, (_, i) => ({ id: 1000 - i, parada: `P-${1000 - i}` }));
    await conCatalogo(registros, { longitudRegistro: 64, intervalo: 100 }, async (catalogo) => {
        assert.equal(catalogo.anclas.length, 10);
        assert.deepEqual(await catalogo.buscar(1), { id: 1, parada: 'P-1' });
        assert.deepEqual(await catalogo.buscar(555), { id: 555, parada: 'P-555' });
        assert.deepEqual(await catalogo.buscar(1000), { id: 1000, parada: 'P-1000' });
    });
});

test('devuelve null para ids que no existen', async () => {
    const registros = Array.from({ length: 50 }, (_, i) => ({ id: (i + 1) * 10 }));
    await conCatalogo(registros, { longitudRegistro: 32, intervalo: 8 }, async (catalogo) => {
        assert.equal(await catalogo.buscar(5), null);
        assert.equal(await catalogo.buscar(15), null);
        assert.equal(await catalogo.buscar(9999), null);
    });
});

test('encuentra ids con huecos dentro de un bloque', async () => {
    const registros = Array.from({ length: 50 }, (_, i) => ({ id: (i + 1) * 10 }));
    await conCatalogo(registros, { longitudRegistro: 32, intervalo: 8 }, async (catalogo) => {
        for (const id of [10, 90, 250, 500]) assert.deepEqual(await catalogo.buscar(id), { id });
    });
});

test('rechaza un registro mas largo que la longitud fija', async () => {
    await assert.rejects(
        conCatalogo([{ id: 1, texto: 'x'.repeat(100) }], { longitudRegistro: 32 }, async () => {}),
        /maximo 31/,
    );
});
