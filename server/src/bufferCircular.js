
/**
 * Cola circular de capacidad fija para tramas de telemetría (RF-05 a RF-07).
 *
 * Utiliza arreglos tipados paralelos para evitar crear objetos por trama.
 * Escribir y leer trabajan en O(1).
 *
 * Memoria: 1 Uint32Array + 3 Uint8Array + 4 Float64Array
 * = 4 + 3 + 32 = 39 bytes por posición.
 */

const TRAYECTOS_POR_CODIGO = [
  undefined,
  'C1_Circuito',
  'L2_Ida',
  'L2_Retorno',
  'L7_Ida',
  'L7_Retorno',
  'L10_Ida',
  'L10_Retorno'
];

const CODIGO_POR_TRAYECTO = Object.fromEntries(
  TRAYECTOS_POR_CODIGO
    .map((id, codigo) => [id, codigo])
    .filter(([id]) => typeof id === 'string')
);

export class BufferCircular {
  constructor(capacidad) {
    if (!Number.isInteger(capacidad) || capacidad <= 0) {
      throw new RangeError('La capacidad debe ser un entero mayor que 0');
    }

    this._capacidad = capacidad;

    this._unidadId = new Uint32Array(capacidad);
    this._rutaId = new Uint8Array(capacidad);
    this._trayectoId = new Uint8Array(capacidad);
    this._lat = new Float64Array(capacidad);
    this._lng = new Float64Array(capacidad);
    this._velocidad = new Float64Array(capacidad);
    this._detenido = new Uint8Array(capacidad);
    this._ts = new Float64Array(capacidad);

    this._cabeza = 0;
    this._cola = 0;
    this._tam = 0;
    this._perdidas = 0;

    this._salidaLeer = {
      unidadId: 0, rutaId: 0, trayectoId: undefined, lat: 0, lng: 0,
      velocidad: 0, detenido: false, ts: 0
    };

    this._salidaUltimo = {
      unidadId: 0, rutaId: 0, trayectoId: undefined, lat: 0, lng: 0,
      velocidad: 0, detenido: false, ts: 0
    };
  }

  escribir(trama) {
    const i = this._cola;

    this._unidadId[i] = trama.unidadId;
    this._rutaId[i] = trama.rutaId;
    this._trayectoId[i] = CODIGO_POR_TRAYECTO[trama.trayectoId] ?? 0;
    this._lat[i] = trama.lat;
    this._lng[i] = trama.lng;
    this._velocidad[i] = trama.velocidad;
    this._detenido[i] = trama.detenido ? 1 : 0;
    this._ts[i] = trama.ts;

    this._cola = (i + 1) % this._capacidad;

    if (this._tam === this._capacidad) {
      this._cabeza = (this._cabeza + 1) % this._capacidad;
      this._perdidas++;
    } else {
      this._tam++;
    }
  }

  leer() {
    if (this._tam === 0) return null;

    const i = this._cabeza;
    const s = this._salidaLeer;

    s.unidadId = this._unidadId[i];
    s.rutaId = this._rutaId[i];
    s.trayectoId = TRAYECTOS_POR_CODIGO[this._trayectoId[i]];
    s.lat = this._lat[i];
    s.lng = this._lng[i];
    s.velocidad = this._velocidad[i];
    s.detenido = this._detenido[i] === 1;
    s.ts = this._ts[i];

    this._cabeza = (i + 1) % this._capacidad;
    this._tam--;

    return s;
  }

  verUltimo() {
    if (this._tam === 0) return null;

    const i = (this._cola - 1 + this._capacidad) % this._capacidad;
    const s = this._salidaUltimo;

    s.unidadId = this._unidadId[i];
    s.rutaId = this._rutaId[i];
    s.trayectoId = TRAYECTOS_POR_CODIGO[this._trayectoId[i]];
    s.lat = this._lat[i];
    s.lng = this._lng[i];
    s.velocidad = this._velocidad[i];
    s.detenido = this._detenido[i] === 1;
    s.ts = this._ts[i];

    return s;
  }

  estaLleno() { return this._tam === this._capacidad; }

  estaVacio() { return this._tam === 0; }

  tamaño() { return this._tam; }

  get capacidad() { return this._capacidad; }

  get perdidas() { return this._perdidas; }

  get bytesReservados() {
    return this._unidadId.byteLength +
      this._rutaId.byteLength +
      this._trayectoId.byteLength +
      this._lat.byteLength +
      this._lng.byteLength +
      this._velocidad.byteLength +
      this._detenido.byteLength +
      this._ts.byteLength;
  }
}
