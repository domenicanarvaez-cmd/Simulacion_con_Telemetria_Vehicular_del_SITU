/**
 * Catalogo en disco con indice disperso (APE 07) para el SITU.
 *
 * - Archivo de registros de LONGITUD FIJA, ordenado por `id` numerico:
 *   el registro k empieza en el byte k * longitudRegistro.
 * - Indice disperso en memoria: 1 ancla { id, desplazamiento } cada `intervalo` registros.
 * - Consulta: busqueda binaria sobre el indice + UNA lectura posicionada al archivo.
 *
 * Cada registro se guarda como JSON relleno con espacios hasta longitudRegistro.
 */
import { open, readFile, writeFile } from 'node:fs/promises';

const RELLENO = ' ';

export class CatalogoIndexado {
    /**
     * @param {string} ruta ruta del archivo .dat (el indice vive en ruta + '.idx')
     * @param {{longitudRegistro:number, intervalo:number, anclas:Array<{id:number, desplazamiento:number}>, total:number}} meta
     */
    constructor(ruta, meta) {
        this.ruta = ruta;
        this.longitudRegistro = meta.longitudRegistro;
        this.intervalo = meta.intervalo;
        this.anclas = meta.anclas;
        this.total = meta.total;
        this.archivo = null; // FileHandle abierto en abrir()
    }

    /**
     * Ordena los registros por id (precondicion de la busqueda binaria),
     * escribe el archivo de longitud fija y su indice disperso.
     * @param {string} ruta
     * @param {Array<{id:number}>} registros
     * @param {{longitudRegistro?:number, intervalo?:number}} [opciones]
     */
    static async construir(ruta, registros, { longitudRegistro = 256, intervalo = 100 } = {}) {
        const ordenados = [...registros].sort((a, b) => a.id - b.id); // se paga una sola vez
        const anclas = [];
        const bloques = ordenados.map((registro, k) => {
            const texto = JSON.stringify(registro);
            const bytes = Buffer.byteLength(texto, 'utf8');
            if (bytes > longitudRegistro - 1) {
                throw new Error(`Registro ${registro.id} ocupa ${bytes} bytes; maximo ${longitudRegistro - 1}`);
            }
            if (k % intervalo === 0) anclas.push({ id: registro.id, desplazamiento: k * longitudRegistro });
            return Buffer.from(texto + RELLENO.repeat(longitudRegistro - 1 - bytes) + '\n', 'utf8');
        });
        await writeFile(ruta, Buffer.concat(bloques));
        const meta = { longitudRegistro, intervalo, anclas, total: ordenados.length };
        await writeFile(ruta + '.idx', JSON.stringify(meta));
        return new CatalogoIndexado(ruta, meta);
    }

    /** Carga solo el indice (pequeno) en memoria; el catalogo sigue en disco. */
    static async cargar(ruta) {
        const meta = JSON.parse(await readFile(ruta + '.idx', 'utf8'));
        return new CatalogoIndexado(ruta, meta);
    }

    async abrir() {
        if (!this.archivo) this.archivo = await open(this.ruta, 'r');
        return this;
    }

    async cerrar() {
        if (this.archivo) await this.archivo.close();
        this.archivo = null;
    }

    /** Busqueda binaria: posicion del ancla con id <= clave, o -1 si la clave es menor que todas. */
    anclaPrevia(id) {
        let bajo = 0, alto = this.anclas.length - 1, resultado = -1;
        while (bajo <= alto) {
            const medio = bajo + Math.floor((alto - bajo) / 2);
            if (this.anclas[medio].id <= id) { resultado = medio; bajo = medio + 1; }
            else alto = medio - 1;
        }
        return resultado;
    }

    /**
     * Busca un registro por id con UNA lectura a disco por cada paso de
     * busqueda binaria dentro del bloque del ancla (los ids pueden tener huecos).
     * Si los ids son consecutivos, el primer intento acierta: 1 sola lectura.
     * @returns {Promise<object|null>}
     */
    async buscar(id) {
        await this.abrir();
        const posAncla = this.anclaPrevia(id);
        if (posAncla < 0) return null;
        const ancla = this.anclas[posAncla];
        const primero = ancla.desplazamiento / this.longitudRegistro;
        const ultimo = Math.min(primero + this.intervalo, this.total) - 1;

        // Intento directo: salto aritmetico (ids consecutivos).
        const directo = primero + (id - ancla.id);
        if (directo >= primero && directo <= ultimo) {
            const registro = await this.leerRegistro(directo);
            if (registro.id === id) return registro;
        }
        // Si hay huecos en los ids: busqueda binaria dentro del bloque en disco.
        let bajo = primero, alto = ultimo;
        while (bajo <= alto) {
            const medio = bajo + Math.floor((alto - bajo) / 2);
            const registro = await this.leerRegistro(medio);
            if (registro.id === id) return registro;
            if (registro.id < id) bajo = medio + 1; else alto = medio - 1;
        }
        return null;
    }

    /** Lectura posicionada del registro k (sin leer los anteriores). */
    async leerRegistro(k) {
        const buffer = Buffer.alloc(this.longitudRegistro);
        await this.archivo.read(buffer, 0, this.longitudRegistro, k * this.longitudRegistro);
        return JSON.parse(buffer.toString('utf8').trimEnd());
    }
}
