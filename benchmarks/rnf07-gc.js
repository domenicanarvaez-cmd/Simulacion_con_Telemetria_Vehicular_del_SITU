/**
 * ============================================================================
 *  Benchmark RNF-03 / RNF-07: impacto del Garbage Collector de V8.
 *
 *  Simula una ingesta continua de tramas y cuenta cuántas veces corre el GC
 *  y cuánto tiempo pausa en total, con dos estrategias:
 *    A) ingenua: push() + shift() sobre un arreglo de capacidad fija
 *    B) BufferCircular: copiar los números a arreglos tipados preasignados
 *
 *  En ambos casos se crea la trama como objeto (igual que hace Socket.io al
 *  recibirla). El arreglo descarta el objeto con shift(), mientras que el
 *  BufferCircular copia sus valores a arreglos tipados.
 *
 *  Ejecutar:  node --expose-gc benchmarks/rnf07-gc.js ingenua
 *             node --expose-gc benchmarks/rnf07-gc.js buffer
 *  Para ver cada recolección en detalle (evidencia del SRS):
 *             node --trace-gc benchmarks/rnf07-gc.js buffer
 * ============================================================================
 */

import { PerformanceObserver, constants } from 'node:perf_hooks';
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BufferCircular } from '../server/src/bufferCircular.js';

// Estrategia elegida por línea de comandos (por defecto, el buffer)
const modo = process.argv[2] === 'ingenua' ? 'ingenua' : 'buffer';

// Volumen simulado: 3 000 000 de tramas ≈ 50 minutos a 1 000 tramas/s
const TRAMAS = 3_000_000;

// Capacidad del buffer según el SRS (C = 10 000)
const C = 10_000;
const RUTA_CSV = join(
  dirname(fileURLToPath(import.meta.url)),
  'resultados-gc.csv',
);
const ENCABEZADO_CSV = 'estrategia,capacidad,tramas,tiempo_ms,gc_menores,gc_mayores,pausa_gc_ms,heap_inicial_bytes,heap_final_bytes,delta_heap_bytes,tramas_retained';

// --- Observador de recolecciones de basura ---
let gcMenores = 0;      // Scavenger: generación joven (barato, frecuente)
let gcMayores = 0;      // Mark-Sweep-Compact: generación vieja (caro)
let pausaTotalMs = 0;   // tiempo total que el GC detuvo el programa

const obs = new PerformanceObserver((lista) => {
  for (const e of lista.getEntries()) {
    // Cada entrada es una recolección; se clasifica por su tipo
    if (e.detail?.kind === constants.NODE_PERFORMANCE_GC_MINOR) gcMenores++;
    else gcMayores++;
    pausaTotalMs += e.duration;
  }
});
obs.observe({ entryTypes: ['gc'] });

// --- Estructuras de cada estrategia ---
const arregloIngenuo = [];            // A) arreglo acotado con push() + shift()
const buffer = new BufferCircular(C); // B) memoria fija reservada una vez

// Prepara el arreglo/buffer a capacidad C antes de medir.
if (modo === 'ingenua') {
  for (let i = 0; i < C; i++) {
    arregloIngenuo.push({ unidadId: (i % 234) + 1, lat: -3.99, lng: -79.2, velocidad: i % 50, ts: i });
  }
} else {
  for (let i = 0; i < C; i++) {
    buffer.escribir({ unidadId: (i % 234) + 1, lat: -3.99, lng: -79.2, velocidad: i % 50, ts: i });
  }
}

// Fuerza una recolección antes de la medición y descarta su impacto.
if (typeof global.gc === 'function') global.gc();
await new Promise((resolve) => setTimeout(resolve, 0));
gcMenores = 0;
gcMayores = 0;
pausaTotalMs = 0;

// Toma una muestra de memoria para ver si crece o se mantiene
const heapInicial = process.memoryUsage().heapUsed;
const t0 = performance.now();

for (let i = 0; i < TRAMAS; i++) {
  // La trama llega como objeto nuevo (lo que entrega Socket.io)
  const trama = { unidadId: (i % 234) + 1, lat: -3.99 + i * 1e-9, lng: -79.2, velocidad: i % 50, ts: i };

  if (modo === 'ingenua') {
    // A) el objeto antiguo queda libre después de shift() y genera basura.
    arregloIngenuo.push(trama);
    arregloIngenuo.shift();
  } else {
    // B) solo se copian los números: el objeto queda libre y muere joven
    buffer.escribir(trama);
    buffer.leer();
  }
}

const t1 = performance.now();

// Deja el buffer lleno después de la última extracción para comparar memoria retenida.
if (modo === 'buffer') {
  buffer.escribir({ unidadId: 1, lat: -3.99, lng: -79.2, velocidad: 0, ts: TRAMAS });
}

// Espera a que el observador entregue las últimas recolecciones.
await new Promise((resolve) => setTimeout(resolve, 0));
obs.disconnect();

// Fuerza GC al finalizar para medir la memoria retenida sin basura pendiente.
if (typeof global.gc === 'function') global.gc();
const heapFinal = process.memoryUsage().heapUsed;

const MiB = (b) => (b / 1048576).toFixed(1);
const tiempoMs = t1 - t0;
const heapDelta = heapFinal - heapInicial;
const tramasRetained = modo === 'ingenua' ? arregloIngenuo.length : buffer.tamaño();

console.log(`Estrategia: ${modo} · ${TRAMAS.toLocaleString('es')} tramas`);
console.log(`  Tiempo total ............ ${tiempoMs.toFixed(0)} ms`);
console.log(`  GC menores (Scavenger) .. ${gcMenores}`);
console.log(`  GC mayores (Mark-Sweep) . ${gcMayores}`);
console.log(`  Pausa total del GC ...... ${pausaTotalMs.toFixed(1)} ms`);
console.log(`  Heap inicial → final .... ${MiB(heapInicial)} → ${MiB(heapFinal)} MiB`);
console.log(`  Delta heap ............... ${MiB(heapDelta)} MiB`);
console.log(`  Tramas retenidas ........ ${tramasRetained}`);

const fila = [
  modo,
  C,
  TRAMAS,
  tiempoMs.toFixed(2),
  gcMenores,
  gcMayores,
  pausaTotalMs.toFixed(2),
  heapInicial,
  heapFinal,
  heapDelta,
  tramasRetained,
].join(',');

if (modo === 'ingenua') {
  writeFileSync(RUTA_CSV, `${ENCABEZADO_CSV}\n${fila}\n`, 'utf8');
} else if (existsSync(RUTA_CSV)) {
  appendFileSync(RUTA_CSV, `${fila}\n`, 'utf8');
} else {
  writeFileSync(RUTA_CSV, `${ENCABEZADO_CSV}\n${fila}\n`, 'utf8');
}

console.log(`  Resultados guardados .... ${RUTA_CSV}`);
