import assert from "node:assert/strict";

import { mergeSort } from "../server/src/ordenamiento/mergeSort.js";
import { quickSort } from "../server/src/ordenamiento/quickSort.js";

import { busquedaSecuencial } from "../server/src/busqueda/busquedaSecuencial.js";
import { busquedaBinaria } from "../server/src/busqueda/busquedaBinaria.js";

import { MonticuloMin } from "../server/src/rutas/monticuloMin.js";

const compararNumeros = (a, b) => a - b;
const COMANDO = "node pruebas/defensa.js";

// Matriz de casos de prueba de la defensa.
const casos = [

  // ==========================================
  // MÓDULO 1: ORDENACIÓN
  // ==========================================

  {
    id: "ORD-01",
    modulo: "Ordenación",
    descripcion: "MergeSort ordena un arreglo desordenado",
    entrada: "[5, 2, 8, 1]",
    salidaEsperada: "[1, 2, 5, 8]",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      const resultado = mergeSort([5, 2, 8, 1], compararNumeros);
      assert.deepEqual(resultado, [1, 2, 5, 8]);
    }
  },

  {
    id: "ORD-02",
    modulo: "Ordenación",
    descripcion: "QuickSort ordena un arreglo desordenado",
    entrada: "[4, 1, 3, 2]",
    salidaEsperada: "[1, 2, 3, 4]",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      const entrada = [4, 1, 3, 2];
      const resultado = quickSort(entrada, compararNumeros);
      assert.deepEqual(resultado, [1, 2, 3, 4]);
    }
  },

  {
    id: "ORD-03",
    modulo: "Ordenación",
    descripcion: "MergeSort procesa un arreglo vacío",
    entrada: "[]",
    salidaEsperada: "[]",
    tipo: "Borde",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(mergeSort([], compararNumeros), []);
    }
  },

  {
    id: "ORD-04",
    modulo: "Ordenación",
    descripcion: "QuickSort procesa un solo elemento",
    entrada: "[7]",
    salidaEsperada: "[7]",
    tipo: "Borde",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(quickSort([7], compararNumeros), [7]);
    }
  },

  {
    id: "ORD-05",
    modulo: "Ordenación",
    descripcion: "MergeSort ordena valores repetidos",
    entrada: "[3, 1, 3, 2, 1]",
    salidaEsperada: "[1, 1, 2, 3, 3]",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(
        mergeSort([3, 1, 3, 2, 1], compararNumeros),
        [1, 1, 2, 3, 3]
      );
    }
  },

  // ==========================================
  // MÓDULO 2: BÚSQUEDA
  // ==========================================

  {
    id: "BUS-01",
    modulo: "Búsqueda",
    descripcion: "Búsqueda secuencial encuentra un elemento",
    entrada: "[10, 20, 30, 40, 50], clave 30",
    salidaEsperada: "{ indice: 2, comparaciones: 3 }",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(
        busquedaSecuencial([10, 20, 30, 40, 50], 30),
        { indice: 2, comparaciones: 3 }
      );
    }
  },

  {
    id: "BUS-02",
    modulo: "Búsqueda",
    descripcion: "Búsqueda binaria encuentra el elemento central",
    entrada: "[10, 20, 30, 40, 50], clave 30",
    salidaEsperada: "{ indice: 2, comparaciones: 1 }",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(
        busquedaBinaria([10, 20, 30, 40, 50], 30),
        { indice: 2, comparaciones: 1 }
      );
    }
  },

  {
    id: "BUS-03",
    modulo: "Búsqueda",
    descripcion: "Búsqueda secuencial procesa un arreglo vacío",
    entrada: "[], clave 10",
    salidaEsperada: "{ indice: -1, comparaciones: 0 }",
    tipo: "Borde",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(
        busquedaSecuencial([], 10),
        { indice: -1, comparaciones: 0 }
      );
    }
  },

  {
    id: "BUS-04",
    modulo: "Búsqueda",
    descripcion: "Búsqueda binaria no encuentra una clave inexistente",
    entrada: "[10, 20, 30, 40, 50], clave 99",
    salidaEsperada: "{ indice: -1, comparaciones: 3 }",
    tipo: "Borde",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(
        busquedaBinaria([10, 20, 30, 40, 50], 99),
        { indice: -1, comparaciones: 3 }
      );
    }
  },

  {
    id: "BUS-05",
    modulo: "Búsqueda",
    descripcion: "Búsqueda binaria encuentra una propiedad de objeto",
    entrada: "[{id:10}, {id:20}, {id:30}], clave 20",
    salidaEsperada: "{ indice: 1, comparaciones: 1 }",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      assert.deepEqual(
        busquedaBinaria(
          [{ id: 10 }, { id: 20 }, { id: 30 }],
          20,
          "id"
        ),
        { indice: 1, comparaciones: 1 }
      );
    }
  },

  // ==========================================
  // MÓDULO 3: HEAP
  // ==========================================

  {
    id: "HEAP-01",
    modulo: "Heap",
    descripcion: "Extrae elementos en orden de menor costo",
    entrada: "Costos: 5, 1, 9, 3, 7",
    salidaEsperada: "[2, 4, 1, 5, 3]",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      const heap = new MonticuloMin();

      [[1, 5], [2, 1], [3, 9], [4, 3], [5, 7]]
        .forEach(([valor, costo]) => heap.insertar(valor, costo));

      const resultado = [];

      while (!heap.estaVacio()) {
        resultado.push(heap.extraerMin().valor);
      }

      assert.deepEqual(resultado, [2, 4, 1, 5, 3]);
    }
  },

  {
    id: "HEAP-02",
    modulo: "Heap",
    descripcion: "Consulta el mínimo sin extraerlo",
    entrada: "A costo 7, B costo 2, C costo 5",
    salidaEsperada: "{ valor: B, costo: 2 } y tamaño 3",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      const heap = new MonticuloMin();

      heap.insertar("A", 7);
      heap.insertar("B", 2);
      heap.insertar("C", 5);

      assert.deepEqual(heap.verMin(), { valor: "B", costo: 2 });
      assert.equal(heap.tamano, 3);
    }
  },

  {
    id: "HEAP-03",
    modulo: "Heap",
    descripcion: "Extrae el mínimo de un montículo vacío",
    entrada: "Heap vacío",
    salidaEsperada: "null",
    tipo: "Borde",
    comando: COMANDO,
    ejecutar() {
      const heap = new MonticuloMin();
      assert.equal(heap.extraerMin(), null);
    }
  },

  {
    id: "HEAP-04",
    modulo: "Heap",
    descripcion: "Consulta el mínimo de un montículo vacío",
    entrada: "Heap vacío",
    salidaEsperada: "null",
    tipo: "Borde",
    comando: COMANDO,
    ejecutar() {
      const heap = new MonticuloMin();
      assert.equal(heap.verMin(), null);
    }
  },

  {
    id: "HEAP-05",
    modulo: "Heap",
    descripcion: "Mantiene los elementos con costos repetidos",
    entrada: "A costo 2, B costo 2, C costo 1",
    salidaEsperada: "Costos extraídos: [1, 2, 2]",
    tipo: "Normal",
    comando: COMANDO,
    ejecutar() {
      const heap = new MonticuloMin();

      heap.insertar("A", 2);
      heap.insertar("B", 2);
      heap.insertar("C", 1);

      const extraidos = [];

      while (!heap.estaVacio()) {
        extraidos.push(heap.extraerMin());
      }

      assert.deepEqual(
        extraidos.map(elemento => elemento.costo),
        [1, 2, 2]
      );

      assert.equal(extraidos.length, 3);
      assert.ok(extraidos.some(elemento => elemento.valor === "A"));
      assert.ok(extraidos.some(elemento => elemento.valor === "B"));
      assert.ok(extraidos.some(elemento => elemento.valor === "C"));
    }
  }
];

// ==========================================
// EJECUCIÓN DE LA MATRIZ
// ==========================================

console.log("\n======================================");
console.log("       GUÍA DE PRUEBAS DE DEFENSA");
console.log("======================================\n");

let aprobadas = 0;
let fallidas = 0;

for (const caso of casos) {
  try {
    caso.ejecutar();
    aprobadas++;

    console.log(`✔ ${caso.id} - ${caso.descripcion}`);
  } catch (error) {
    fallidas++;

    console.error(`✘ ${caso.id} - ${caso.descripcion}`);
    console.error(`  Motivo: ${error.message}`);
  }
}

console.log("\n======================================");
console.log("             RESUMEN");
console.log("======================================");
console.log(`Total de pruebas: ${casos.length}`);
console.log(`Aprobadas: ${aprobadas}`);
console.log(`Fallidas: ${fallidas}`);

if (fallidas === 0) {
  console.log("\n✔ TODAS LAS PRUEBAS FUERON APROBADAS");
} else {
  console.log("\n✘ EXISTEN PRUEBAS QUE REQUIEREN REVISIÓN");
  process.exitCode = 1;
}