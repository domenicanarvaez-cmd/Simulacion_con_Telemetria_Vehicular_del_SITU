import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GestorEscenarios } from '../src/escenarios/gestorEscenarios.js';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  guardarEscenariosJSON,
  cargarEscenariosJSON,
} from '../src/escenarios/persistenciaEscenarios.js';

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

test('Persistencia JSON: guarda y restaura pilas y recorridos vigentes tras reinicio', () => {
  const dirTemporal = mkdtempSync(join(tmpdir(), 'escenarios-test-'));
  const rutaArchivo = join(dirTemporal, 'data', 'escenarios.json');

  try {
    // 1. Primera ejecución del servidor
    let rutaActual = [1, 2, 3];
    const gestor1 = new GestorEscenarios((_lineaId, nodos) => {
      rutaActual = nodos;
    });

    gestor1.aplicar(101, [1, 2, 3], [1, 4, 3], 'Desvío A');
    gestor1.aplicar(101, [1, 4, 3], [1, 5, 3], 'Desvío B');
    gestor1.deshacer(); // Queda vigente [1, 4, 3]; Desvío B pasa a rehacer

    guardarEscenariosJSON(rutaArchivo, gestor1.exportar());

    // 2. Reinicio del servidor con un nuevo GestorEscenarios
    let rutaRestaurada = [1, 2, 3];
    const gestor2 = new GestorEscenarios((_lineaId, nodos) => {
      rutaRestaurada = nodos;
    });

    const datosCargados = cargarEscenariosJSON(rutaArchivo);
    assert.ok(datosCargados);
    gestor2.importar(datosCargados);

    // Verificamos que la ruta vigente y las pilas se restauraron exactas
    assert.deepEqual(rutaRestaurada, [1, 4, 3]);
    assert.equal(gestor2.estado().puedeDeshacer, true);
    assert.equal(gestor2.estado().puedeRehacer, true);
    assert.equal(gestor2.estado().historial[0].descripcion, 'Desvío A');
    assert.equal(gestor2.estado().rehacer[0].descripcion, 'Desvío B');

    // Verificamos que aún se puede rehacer tras el reinicio
    gestor2.rehacer();
    assert.deepEqual(rutaRestaurada, [1, 5, 3]);
  } finally {
    rmSync(dirTemporal, { recursive: true, force: true });
  }
});

test('Persistencia JSON: maneja archivo inexistente o corrupto sin fallar', () => {
  const dirTemporal = mkdtempSync(join(tmpdir(), 'escenarios-err-'));
  const rutaInexistente = join(dirTemporal, 'no-existe.json');
  const rutaCorrupta = join(dirTemporal, 'corrupto.json');

  try {
    assert.equal(cargarEscenariosJSON(rutaInexistente), null);

    writeFileSync(rutaCorrupta, '{ json invalido !!!', 'utf8');
    assert.equal(cargarEscenariosJSON(rutaCorrupta), null);
  } finally {
    rmSync(dirTemporal, { recursive: true, force: true });
  }
});
