/**
 * Planificador energetico del servidor SITU (APE 08).
 * Despacha primero la tarea de computo con menor consumo estimado (Wh),
 * usando el Heap binario del proyecto como Min-Heap: O(log n) por operacion
 * en lugar del recorrido O(n) del planificador lineal.
 *
 * Ejemplos de tareas: evaluar tramos de una linea, recalcular metricas,
 * consultar OSRM para un trayecto.
 */
import { Heap } from './heap.js';

/**
 * Menor consumo primero. Si dos tareas consumen lo mismo, sale la que llego
 * antes (orden de llegada), para que el despacho sea reproducible.
 */
export function comparadorConsumo(a, b) {
    if (a.consumoWh !== b.consumoWh) return a.consumoWh - b.consumoWh;
    return a.llegada - b.llegada;
}

export class PlanificadorEnergetico {
    #heap = new Heap(comparadorConsumo);
    #llegadas = 0;

    /**
     * Agrega una tarea a la cola. O(log n)
     * @param {{ id: string, consumoWh: number }} tarea
     */
    agregar(tarea) {
        if (!tarea || typeof tarea !== 'object') {
            throw new TypeError('La tarea debe ser un objeto');
        }
        if (!Number.isFinite(tarea.consumoWh) || tarea.consumoWh < 0) {
            throw new RangeError('consumoWh debe ser un numero mayor o igual a 0');
        }
        this.#heap.insertar({ ...tarea, llegada: this.#llegadas++ });
    }

    /** Tarea de menor consumo sin sacarla, o undefined si no hay. O(1) */
    siguiente() {
        return this.#heap.verRaiz();
    }

    /** Saca y devuelve la tarea de menor consumo, o undefined si no hay. O(log n) */
    despachar() {
        return this.#heap.extraer();
    }

    /**
     * Despacha tareas de menor a mayor consumo mientras quepan en el presupuesto.
     * Se detiene en la primera que no cabe: si la mas barata no cabe, ninguna cabe.
     * O(k log n), con k = tareas despachadas.
     * @param {number} presupuestoWh
     * @returns {{ despachadas: object[], consumoTotalWh: number }}
     */
    despacharConPresupuesto(presupuestoWh) {
        if (!Number.isFinite(presupuestoWh) || presupuestoWh < 0) {
            throw new RangeError('presupuestoWh debe ser un numero mayor o igual a 0');
        }
        const despachadas = [];
        let consumoTotalWh = 0;
        while (!this.#heap.estaVacio()
            && consumoTotalWh + this.#heap.verRaiz().consumoWh <= presupuestoWh) {
            const tarea = this.#heap.extraer();
            consumoTotalWh += tarea.consumoWh;
            despachadas.push(tarea);
        }
        return { despachadas, consumoTotalWh };
    }

    tamano() {
        return this.#heap.tamano();
    }

    estaVacio() {
        return this.#heap.estaVacio();
    }
}
