/**
 * Demostración integrada para la defensa U2.
 *
 * Flujo: tramas sobre las paradas reales del SITU (L2, L7, L10)
 *   -> BufferCircular (FIFO, O(1))
 *   -> ordenación por unidadId y ts (MergeSort o QuickSort)
 *   -> búsqueda de una unidad: secuencial (sin ordenar) frente a binaria (ordenado)
 *   -> cola de prioridad (Heap) con las 5 unidades más urgentes.
 *
 * Ejecutar: node pruebas/demoIntegrada.js [unidades] [unidadBuscada] [quick]
 * Ejemplo:  node pruebas/demoIntegrada.js 234 150
 */

import { performance } from 'node:perf_hooks';

import { BufferCircular } from '../server/src/bufferCircular.js';
import { mergeSort } from '../server/src/ordenamiento/mergeSort.js';
import { quickSort } from '../server/src/ordenamiento/quickSort.js';
import { busquedaSecuencial } from '../server/src/busqueda/busquedaSecuencial.js';
import { busquedaBinaria } from '../server/src/busqueda/busquedaBinaria.js';
import { ColaPrioridad } from '../server/src/heap/colaPrioridad.js';
import { crearGenerador } from '../server/src/ordenamiento/generador.js';
import { LISTA_RUTAS_SITU } from '../shared/rutasSitu.js';

const UNIDADES = Number(process.argv[2]) || 234;
const BUSCADA = Number(process.argv[3]) || 150;
const USAR_QUICK = process.argv[4] === 'quick';
const TRAMAS_POR_UNIDAD = 10;
const aleatorio = crearGenerador(2026);

// Paradas reales de las tres líneas (ida y retorno).
const paradas = LISTA_RUTAS_SITU.flatMap((linea) =>
  Object.values(linea.trayectos).flatMap((t) => t.paradas),
);

// 1) Ingesta: cada unidad envía tramas a 1 Hz cerca de una parada real.
const buffer = new BufferCircular(UNIDADES * TRAMAS_POR_UNIDAD);
const inicio = Date.now();
const orden = Array.from({ length: UNIDADES }, (_, i) => i + 1);
for (let s = 0; s < TRAMAS_POR_UNIDAD; s++) {
  // Las unidades no reportan en orden: se baraja el orden de llegada.
  for (let i = orden.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  for (const u of orden) {
    const p = paradas[(u * 7 + s) % paradas.length];
    const detenida = aleatorio() < 0.05;
    buffer.escribir({
      unidadId: u,
      lat: p.lat + (aleatorio() - 0.5) * 0.001,
      lng: p.lon + (aleatorio() - 0.5) * 0.001,
      velocidad: detenida ? 0 : Number((aleatorio() * 60).toFixed(1)),
      ts: inicio + s * 1000,
    });
  }
}
console.log(`1) Ingesta: ${UNIDADES * TRAMAS_POR_UNIDAD} tramas en el BufferCircular (${paradas.length} paradas reales del SITU)`);

// 2) Se copia el contenido del buffer (leer() reutiliza su objeto de salida).
const tramas = [];
for (let t = buffer.leer(); t !== null; t = buffer.leer()) tramas.push({ ...t });

// 3) Búsqueda secuencial sobre los datos tal como llegaron (sin orden).
const sec = busquedaSecuencial(tramas, BUSCADA, 'unidadId');
const secNo = busquedaSecuencial(tramas, 99999, 'unidadId');
console.log(`\n2) Búsqueda secuencial sin ordenar`);
console.log(`   unidad ${BUSCADA}: posición ${sec.indice}, ${sec.comparaciones} comparaciones`);
console.log(`   unidad 99999 (no existe): ${secNo.comparaciones} comparaciones (recorre todo)`);

// 4) Ordenación por unidadId y luego ts.
const porUnidadYTs = (a, b) => (a.unidadId - b.unidadId) || (a.ts - b.ts);
const algoritmo = USAR_QUICK ? quickSort : mergeSort;
const t0 = performance.now();
const ordenadas = algoritmo(tramas, porUnidadYTs);
const t1 = performance.now();
console.log(`\n3) ${USAR_QUICK ? 'QuickSort' : 'MergeSort'} ordenó ${ordenadas.length} tramas en ${(t1 - t0).toFixed(3)} ms`);
console.table(ordenadas.slice(0, 5).map(({ unidadId, velocidad, ts }) => ({ unidadId, velocidad, ts })));

// 5) Búsqueda binaria sobre el arreglo ordenado (precondición cumplida).
const bin = busquedaBinaria(ordenadas, BUSCADA, 'unidadId');
const binNo = busquedaBinaria(ordenadas, 99999, 'unidadId');
console.log(`4) Búsqueda binaria sobre el arreglo ordenado`);
console.log(`   unidad ${BUSCADA}: posición ${bin.indice}, ${bin.comparaciones} comparaciones`);
console.log(`   unidad 99999 (no existe): ${binNo.comparaciones} comparaciones`);
console.log(`   Peor caso teórico: floor(log2(${ordenadas.length})) + 1 = ${Math.floor(Math.log2(ordenadas.length)) + 1}`);

// 6) Priorización con Heap: última trama de cada unidad, más urgente primero.
const ultimas = new BufferCircular(UNIDADES);
for (let i = 0; i < ordenadas.length; i++) {
  const sig = ordenadas[i + 1];
  if (!sig || sig.unidadId !== ordenadas[i].unidadId) ultimas.escribir(ordenadas[i]);
}
const cola = new ColaPrioridad();
cola.ingestarDesdeBuffer(ultimas);
console.log(`\n5) Cola de prioridad (Heap): 5 unidades más urgentes de ${cola.tamano()}`);
console.table(cola.extraerTopK(5).map(({ unidadId, velocidad, retraso }) => ({ unidadId, velocidad, retraso })));
