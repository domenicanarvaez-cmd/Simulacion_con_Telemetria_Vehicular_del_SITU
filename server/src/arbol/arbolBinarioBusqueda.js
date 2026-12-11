/**
 * Arbol Binario de Busqueda (BST) para el catalogo del SITU.
 * Indexa registros (paradas, buses, etc.) por una clave comparable y permite
 * insertar, buscar, listar en orden y consultar por rango sin reordenar.
 *
 * Invariante: claves del subarbol izquierdo < clave del nodo < claves del derecho.
 */

class NodoBST {
    constructor(clave, dato) {
        this.clave = clave;
        this.dato = dato;
        this.izq = null;
        this.der = null;
    }
}

class ArbolBinarioBusqueda {
    constructor() {
        this.raiz = null;
        this.tamanio = 0;
    }

    insertar(clave, dato) {
        this.raiz = this._insertar(this.raiz, clave, dato);
    }

    _insertar(nodo, clave, dato) {
        if (nodo === null) {
            this.tamanio++;
            return new NodoBST(clave, dato);
        }
        if (clave < nodo.clave)      nodo.izq = this._insertar(nodo.izq, clave, dato);
        else if (clave > nodo.clave) nodo.der = this._insertar(nodo.der, clave, dato);
        else                         nodo.dato = dato;
        return nodo;
    }

    /** @returns {*} dato asociado a la clave, o null si no existe. */
    buscar(clave, nodo = this.raiz) {
        if (nodo === null) return null;
        if (clave === nodo.clave) return nodo.dato;
        return this.buscar(clave, clave < nodo.clave ? nodo.izq : nodo.der);
    }

    /** Datos con clave en [min, max], en orden ascendente. */
    rango(min, max, nodo = this.raiz, salida = []) {
        if (nodo === null) return salida;
        if (min < nodo.clave) this.rango(min, max, nodo.izq, salida);
        if (min <= nodo.clave && nodo.clave <= max) salida.push(nodo.dato);
        if (nodo.clave < max) this.rango(min, max, nodo.der, salida);
        return salida;
    }

    /** Todos los datos ordenados por clave (recorrido inorden). */
    enOrden(nodo = this.raiz, salida = []) {
        if (nodo === null) return salida;
        this.enOrden(nodo.izq, salida);
        salida.push(nodo.dato);
        this.enOrden(nodo.der, salida);
        return salida;
    }

    altura(nodo = this.raiz) {
        if (nodo === null) return 0;
        return 1 + Math.max(this.altura(nodo.izq), this.altura(nodo.der));
    }
}

module.exports = { NodoBST, ArbolBinarioBusqueda };
