import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IndiceUnidades } from '../src/arbol/indiceUnidades.js';
import { BufferCircular } from '../src/bufferCircular.js';
import { crearProcesador, crearConsumidor } from '../src/ingesta.js';

function crearTrama(unidadId, velocidad = 30, ts = 1700000000000) {
  return {
    unidadId,
    lat: -3.9931,
    lng: -79.2042,
    velocidad,
    ts,
    rutaId: 'L1',
    trayectoId: 'L1_Ida',
    detenido: false,
  };
}

describe('IndiceUnidades (integración BST con telemetría)', () => {
  it('inserta nuevas unidades y actualiza existentes sin duplicar nodos', () => {
    const indice = new IndiceUnidades();

    indice.actualizar(crearTrama(105, 25, 1000));
    indice.actualizar(crearTrama(102, 40, 2000));
    // Actualizamos unidad 105 con nueva velocidad y timestamp
    indice.actualizar(crearTrama(105, 50, 3000));

    assert.equal(indice.totalUnidades, 2);

    const u105 = indice.buscarUnidad(105);
    assert.equal(u105.velocidad, 50);
    assert.equal(u105.ts, 3000);
  });

  it('busca unidades existentes y retorna null para inexistentes', () => {
    const indice = new IndiceUnidades();
    indice.actualizar(crearTrama(101, 32, 1000));

    const encontrada = indice.buscarUnidad(101);
    assert.ok(encontrada);
    assert.equal(encontrada.unidadId, 101);
    assert.equal(encontrada.velocidad, 32);

    assert.equal(indice.buscarUnidad(999), null);
    assert.equal(indice.buscarUnidad(null), null);
  });

  it('devuelve unidades dentro de un rango [min, max] ordenadas por ID', () => {
    const indice = new IndiceUnidades();
    [110, 102, 108, 101, 105].forEach((id) => {
      indice.actualizar(crearTrama(id));
    });

    const rango = indice.unidadesEnRango(102, 108);
    const ids = rango.map((u) => u.unidadId);

    assert.deepEqual(ids, [102, 105, 108]);
  });

  it('lista todas las unidades activas ordenadas ascendentemente por unidadId', () => {
    const indice = new IndiceUnidades();
    indice.actualizar(crearTrama(104));
    indice.actualizar(crearTrama(101));
    indice.actualizar(crearTrama(103));
    indice.actualizar(crearTrama(102));

    const ordenadas = indice.listarOrdenadas();
    assert.deepEqual(
      ordenadas.map((u) => u.unidadId),
      [101, 102, 103, 104]
    );
  });

  it('mantiene copias independientes al consumir desde BufferCircular con crearConsumidor', () => {
    const buffer = new BufferCircular(10);
    const indice = new IndiceUnidades();
    const metricas = {
      registrarRecibida() {},
      registrarInvalida() {},
      registrarConsumo() {},
    };
    const flotaMock = {
      procesar() {
        return true;
      },
    };

    const procesar = crearProcesador({
      buffer,
      metricas,
      validar: () => true,
    });
    const consumir = crearConsumidor({
      buffer,
      metricas,
      flota: flotaMock,
      reloj: () => 5000,
      indiceUnidades: indice,
    });

    procesar(crearTrama(101, 15, 1000));
    procesar(crearTrama(102, 45, 2000));

    const totalProcesadas = consumir();
    assert.equal(totalProcesadas, 2);

    assert.equal(indice.buscarUnidad(101).unidadId, 101);
    assert.equal(indice.buscarUnidad(101).velocidad, 15);
    assert.equal(indice.buscarUnidad(102).unidadId, 102);
    assert.equal(indice.buscarUnidad(102).velocidad, 45);
  });
});