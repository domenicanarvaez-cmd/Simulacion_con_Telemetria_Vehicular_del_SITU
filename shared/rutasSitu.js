// shared/rutasSitu.js
import telemetriaRaw from './telemetria_rutas_loja.json' with { type: 'json' };

/**
 * Construye un índice rápido { "P-01": { lat, lon, nombre, ... } }
 * a partir de `catalogo_paradas` del JSON.
 */
function construirIndiceParadas(jsonRoot) {
  const indice = new Map();
  const catalogo = jsonRoot?.catalogo_paradas;

  if (Array.isArray(catalogo)) {
    for (const item of catalogo) {
      const id = item.id || item.parada_id;
      if (id && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))) {
        indice.set(String(id), {
          id: String(id),
          nombre: item.nombre || item.name || `Parada ${id}`,
          lat: Number(item.lat),
          lon: Number(item.lon),
        });
      }
    }
  } else if (catalogo && typeof catalogo === 'object') {
    for (const [id, item] of Object.entries(catalogo)) {
      if (item && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))) {
        indice.set(String(id), {
          id: String(id),
          nombre: item.nombre || item.name || `Parada ${id}`,
          lat: Number(item.lat),
          lon: Number(item.lon),
        });
      }
    }
  }

  return indice;
}

function obtenerContenedorRutas(jsonRoot) {
  if (jsonRoot.L2_Ida || jsonRoot.L7_Ida || jsonRoot.L10_Ida) {
    return jsonRoot;
  }
  for (const key of Object.keys(jsonRoot)) {
    const val = jsonRoot[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      if (val.L2_Ida || val.L7_Ida || val.L10_Ida) {
        return val;
      }
    }
  }
  return jsonRoot;
}

const indiceParadas = construirIndiceParadas(telemetriaRaw);
const rutasMap = obtenerContenedorRutas(telemetriaRaw);

function obtenerTrayectoCrudo(nombreBuscado) {
  if (rutasMap[nombreBuscado]) return rutasMap[nombreBuscado];

  const claveNormalizada = nombreBuscado.toLowerCase().replace(/_/g, '');
  const claveReal = Object.keys(rutasMap).find(
    (k) => k.toLowerCase().replace(/_/g, '') === claveNormalizada
  );
  return claveReal ? rutasMap[claveReal] : null;
}

function formatearTrayecto(keyTrayecto, sentidoFallback) {
  const data = obtenerTrayectoCrudo(keyTrayecto);

  if (!data) {
    console.error(`[rutasSitu] No se encontró "${keyTrayecto}". Claves disponibles:`, Object.keys(rutasMap));
    return {
      id: keyTrayecto,
      sentido: sentidoFallback,
      origen: '',
      destino: '',
      distancia_total_m: 0,
      paradas: [],
      vertices: [],
      trazado: []
    };
  }

  const verticesCrudos = data.vertices || data.puntos || data.coordenadas || [];
  const vertices = verticesCrudos.map((v, idx) => ({
    indice: v.indice ?? idx,
    lat: Number(v.lat),
    lon: Number(v.lon),
    distancia_acumulada_m: Number(v.distancia_acumulada_m ?? 0)
  }));

  const paradasCrudas = data.paradas || data.estaciones || [];
  const paradas = paradasCrudas
    .map((p, index) => {
      const refId = String(p.parada_id || p.id || '');
      const delCatalogo = indiceParadas.get(refId);

      // Prioridad: 1) Catálogo de paradas, 2) Coordenada directa, 3) Vértice cercano en ruta
      const verticeRef =
        typeof p.vertice_cercano_idx === 'number' ? vertices[p.vertice_cercano_idx] : null;

      const lat = Number(
        delCatalogo?.lat ?? p.lat ?? p.latitude ?? verticeRef?.lat ?? NaN
      );
      const lon = Number(
        delCatalogo?.lon ?? p.lon ?? p.lng ?? p.longitude ?? verticeRef?.lon ?? NaN
      );

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        return null;
      }

      return {
        id: refId || `${keyTrayecto}_P${index + 1}`,
        nombre: delCatalogo?.nombre || p.nombre || p.name || `Parada ${index + 1}`,
        lat,
        lon,
        coordenadas: [lat, lon],
        orden: p.orden ?? p.indice ?? index + 1,
        distancia_acumulada_m: p.distancia_en_ruta_m ?? p.distancia_acumulada_m ?? null
      };
    })
    .filter(Boolean);

  const trazado = vertices.map((v) => [v.lat, v.lon]);

  return {
    id: data.ruta_id || keyTrayecto,
    linea: data.linea || keyTrayecto.split('_')[0],
    sentido: data.sentido || sentidoFallback,
    origen: data.origen || '',
    destino: data.destino || '',
    distancia_total_m: Number(data.distancia_total_m ?? 0),
    paradas,
    vertices,
    trazado
  };
}

export const RUTAS_SITU = {
  L2: {
    id: 'L2',
    tipo: 'lineal',
    numero: '2',
    nombre: 'Línea 2',
    color: '#D32F2F',
    trayectos: {
      ida: formatearTrayecto('L2_Ida', 'Ida'),
      retorno: formatearTrayecto('L2_Retorno', 'Retorno')
    }
  },
  L7: {
    id: 'L7',
    tipo: 'lineal',
    numero: '7',
    nombre: 'Línea 7',
    color: '#1565C0',
    trayectos: {
      ida: formatearTrayecto('L7_Ida', 'Ida'),
      retorno: formatearTrayecto('L7_Retorno', 'Retorno')
    }
  },
  L10: {
    id: 'L10',
    tipo: 'lineal',
    numero: '10',
    nombre: 'Línea 10',
    color: '#2E7D32',
    trayectos: {
      ida: formatearTrayecto('L10_Ida', 'Ida'),
      retorno: formatearTrayecto('L10_Retorno', 'Retorno')
    }
  }
};

export const LISTA_RUTAS_SITU = Object.values(RUTAS_SITU);

export default RUTAS_SITU;