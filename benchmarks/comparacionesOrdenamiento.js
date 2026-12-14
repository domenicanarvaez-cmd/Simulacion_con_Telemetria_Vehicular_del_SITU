/**
 * Cuenta las comparaciones de MergeSort y QuickSort con los mismos datos
 * y semillas que server/src/ordenamiento/benchmark.js (5 repeticiones por
 * tamaño, semilla = tamaño + repetición * 1000).
 *
 * Ejecutar: node benchmarks/comparacionesOrdenamiento.js
 * Salida:   resultados_comparaciones.csv en la raíz del repositorio.
 */

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mergeSort } from '../server/src/ordenamiento/mergeSort.js';
import { quickSort } from '../server/src/ordenamiento/quickSort.js';
import { generarRegistros } from '../server/src/ordenamiento/generador.js';

const TAMANOS = [1000, 10000, 100000];
const REPETICIONES = 5;
const RUTA_CSV = resolve(dirname(fileURLToPath(import.meta.url)), '../resultados_comparaciones.csv');

const compararTelemetria = (a, b) =>
  (a.velocidad - b.velocidad) || (a.ts - b.ts) || (a.unidadId - b.unidadId);

function contar(algoritmo, datos) {
  let comparaciones = 0;
  algoritmo(datos.map((r) => ({ ...r })), (a, b) => {
    comparaciones++;
    return compararTelemetria(a, b);
  });
  return comparaciones;
}

const filas = ['algoritmo,tamano,comparaciones_promedio,n_log2_n'];

for (const n of TAMANOS) {
  const totales = { MergeSort: 0, QuickSort: 0 };
  for (let r = 1; r <= REPETICIONES; r++) {
    const datos = generarRegistros(n, n + r * 1000);
    totales.MergeSort += contar(mergeSort, datos);
    totales.QuickSort += contar(quickSort, datos);
  }
  const referencia = Math.round(n * Math.log2(n));
  for (const [nombre, total] of Object.entries(totales)) {
    const promedio = Math.round(total / REPETICIONES);
    filas.push(`${nombre},${n},${promedio},${referencia}`);
    console.log(`${nombre.padEnd(10)} n=${String(n).padStart(6)}  comparaciones=${promedio}  n·log2(n)=${referencia}`);
  }
}

writeFileSync(RUTA_CSV, filas.join('\n') + '\n');
console.log(`\nCSV guardado en ${RUTA_CSV}`);
