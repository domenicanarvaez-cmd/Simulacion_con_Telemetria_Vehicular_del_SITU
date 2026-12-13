// shared/rutasSitu.js
import telemetriaRaw from './telemetria_rutas_loja.json' with { type: 'json' };

/**
 * Localiza el objeto contenedor donde viven L2_Ida, L7_Ida, etc.
 * Funciona tanto si están en la raíz como si están dentro de una clave padre (ej. "rutas").
 */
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

const rutasMap = obtenerContenedorRutas(telemetriaRaw);

/**
 * Busca el trayecto ignorando diferencias de mayúsculas o guiones bajos
 */
function obtenerTrayectoCrudo(nombreBuscado) {
  if (rutasMap[nombreBuscado]) {
    return rutasMap[nombreBuscado];
  }

  const claveNormalizada = nombreBuscado.toLowerCase().replace(/_/g, '');
  const claveReal = Object.keys(rutasMap).find(
    (k) => k.toLowerCase().replace(/_/g, '') === claveNormalizada
  );

  return claveReal ? rutasMap[claveReal] : null;
}

/**
 * Normaliza un trayecto conservando los metadatos reales y distancias acumuladas
 */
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

  const paradasCrudas = data.paradas || data.estaciones || [];
  const paradas = paradasCrudas.map((p, index) => {
    const lat = Number(p.lat ?? p.latitude ?? (Array.isArray(p) ? p[0] : 0));
    const lon = Number(p.lon ?? p.lng ?? p.longitude ?? (Array.isArray(p) ? p[1] : 0));

    return {
      id: p.id || p.parada_id || `${keyTrayecto}_P${index + 1}`,
      nombre: p.nombre || p.name || `Parada ${index + 1}`,
      lat,
      lon,
      coordenadas: [lat, lon],
      orden: p.orden ?? p.indice ?? index + 1,
      distancia_acumulada_m: p.distancia_en_ruta_m ?? p.distancia_acumulada_m ?? null
    };
  });

  const verticesCrudos = data.vertices || data.puntos || data.coordenadas || [];
  const vertices = verticesCrudos.map((v, idx) => ({
    indice: v.indice ?? idx,
    lat: Number(v.lat),
    lon: Number(v.lon),
    distancia_acumulada_m: Number(v.distancia_acumulada_m ?? 0)
  }));

  // Array simple [lat, lon] listo para polilíneas de mapas (Leaflet / Mapbox)
  const trazado = vertices.map((v) => [v.lat, v.lon]);

  return {
    id: data.ruta_id || keyTrayecto,
    linea: data.linea || keyTrayecto.split('_')[0],
    sentido: data.sentido || sentidoFallback,
    origen: data.origen || '',
    destino: data.destino || '',
    distancia_total_m: Number(data.distancia_total_m ?? 0),
    paradas,
    vertices, // Objetos completos con indice y distancia_acumulada_m para el simulador
    trazado   // Pares [lat, lon] directos para dibujar en mapa
  };
}

/**
 * Catálogo principal de las 3 rutas del SITU Loja (L2, L7 y L10)
 */
export const RUTAS_SITU = {
  L2: {
    id: 'L2',
    numero: '2',
    nombre: 'Línea 2',
    color: '#E63946',
    trayectos: {
      ida: formatearTrayecto('L2_Ida', 'Ida'),
      retorno: formatearTrayecto('L2_Retorno', 'Retorno')
    }
  },
  L7: {
    id: 'L7',
    numero: '7',
    nombre: 'Línea 7',
    color: '#1D3557',
    trayectos: {
      ida: formatearTrayecto('L7_Ida', 'Ida'),
      retorno: formatearTrayecto('L7_Retorno', 'Retorno')
    }
  },
  L10: {
    id: 'L10',
    numero: '10',
    nombre: 'Línea 10',
    color: '#2A9D8F',
    trayectos: {
      ida: formatearTrayecto('L10_Ida', 'Ida'),
      retorno: formatearTrayecto('L10_Retorno', 'Retorno')
    }
  }
};

export const LISTA_RUTAS_SITU = Object.values(RUTAS_SITU);

export default RUTAS_SITU;