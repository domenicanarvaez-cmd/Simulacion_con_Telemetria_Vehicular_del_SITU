import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Polygon,
  CircleMarker,
  Popup,
  Tooltip,
  useMap
} from 'react-leaflet';
import { unirRecorrido } from './unirRecorrido.js';

const CENTRO_LOJA = [-3.99, -79.20];

// Color de las cabinas de transporte, distinto del de las líneas.
const COLOR_CABINA = '#F9A825';

// Colores diferenciados por línea de transporte.
const PALETA = [
  '#1565C0',
  '#D32F2F',
  '#2E7D32',
  '#7B1FA2',
  '#EF6C00',
  '#00838F',
  '#AD1457',
  '#5D4037',
  '#455A64',
  '#827717',
  '#283593'
];

const NOMBRES_RUTAS_SIMULADAS = {
  0: 'C1 (Circuito de prueba)',
  1: 'L2',
  2: 'L7',
  3: 'L10'
};

function obtenerIdRelacion(feature) {
  const id = feature.properties?.['@id'];

  if (!id?.startsWith('relation/')) return null;

  return id.slice('relation/'.length);
}

function normalizarRef(ref, id) {
  return String(ref || `Ruta-${id}`)
    .replace(/\s+/g, '')
    .toUpperCase();
}

// GeoJSON utiliza [longitud, latitud] y Leaflet utiliza [latitud, longitud].
function convertirGeometria(geometry) {
  const convertirPunto = ([lng, lat]) => [lat, lng];

  if (geometry?.type === 'LineString') {
    return [geometry.coordinates.map(convertirPunto)];
  }

  if (geometry?.type === 'MultiLineString') {
    return geometry.coordinates.map(segmento =>
      segmento.map(convertirPunto)
    );
  }

  return [];
}

// Ajusta el mapa para mostrar los recorridos completos.
function AjustarVista({ posiciones }) {
  const mapa = useMap();

  useEffect(() => {
    if (posiciones.length > 0) {
      mapa.fitBounds(posiciones, {
        padding: [25, 25],
        maxZoom: 14
      });
    }
  }, [mapa, posiciones]);

  return null;
}

export default function Mapa({ flota }) {
  const [geojson, setGeojson] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // Cargar los datos geográficos desde la carpeta pública.
  useEffect(() => {
    const controlador = new AbortController();

    fetch(`${import.meta.env.BASE_URL}data/rutas_situ_loja.geojson`, {
      signal: controlador.signal
    })
      .then(response => {
        if (!response.ok) {
          throw new Error(`No se pudo cargar el GeoJSON: ${response.status}`);
        }

        return response.json();
      })
      .then(datos => {
        setGeojson(datos);
        setError('');
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controlador.abort();
  }, []);

  // Procesar las rutas, colores y paradas.
  const datosMapa = useMemo(() => {
    const vacio = {
     rutas: [],
     paradas: [],
     plataformas: [],
     leyenda: [],
     posiciones: [],
     sinNombre: 0,
     incompletas: 0
     };
    if (!geojson?.features) return vacio;

    const elementos = geojson.features;

    // Importante: se aceptan únicamente relaciones, no vías individuales.
    const rutasOriginales = elementos.filter(feature => {
      const p = feature.properties || {};

      return (
        obtenerIdRelacion(feature) !== null &&
        p.type === 'route' &&
        p.route === 'bus' &&
        ['LineString', 'MultiLineString'].includes(feature.geometry?.type)
      );
    });

    // Agrupar relaciones de ida y retorno por referencia de línea.
    const grupos = new Map();

    for (const feature of rutasOriginales) {
      const p = feature.properties;
      const id = obtenerIdRelacion(feature);
      const ref = normalizarRef(p.ref, id);

      if (!grupos.has(ref)) {
        grupos.set(ref, {
          ref,
          nombres: [],
          rutas: []
        });
      }

      const grupo = grupos.get(ref);

      grupo.rutas.push(feature);

      if (p.name && !grupo.nombres.includes(p.name)) {
        grupo.nombres.push(p.name);
      }
    }

    // Asignar un color estable a cada línea.
    const colorPorLinea = new Map(
      [...grupos.keys()].map((ref, i) => [
        ref,
        PALETA[i % PALETA.length]
      ])
    );

    const rutas = rutasOriginales.map(feature => {
      const p = feature.properties;
      const id = obtenerIdRelacion(feature);
      const ref = normalizarRef(p.ref, id);

      return {
        id,
        ref,
        nombre: p.name || ref,
        desde: p.from || '',
        hasta: p.to || '',
        color: colorPorLinea.get(ref),
        fixme: Boolean(p.fixme),
        caminos: unirRecorrido(convertirGeometria(feature.geometry))
      };
    });

    // Índice para vincular los puntos con sus relaciones de transporte.
    const rutasPorId = new Map(
      rutas.map(ruta => [ruta.id, ruta])
    );

    // Extraer paradas y plataformas que tengan geometría puntual.
    const paradas = elementos.flatMap(feature => {
      const p = feature.properties || {};

      if (
        feature.geometry?.type !== 'Point' ||
        !['stop_position', 'platform'].includes(p.public_transport)
      ) {
        return [];
      }

      const relaciones = Array.isArray(p['@relations'])
        ? p['@relations']
        : [];

      const asociadas = [
        ...new Map(
          relaciones
            .map(relacion =>
              rutasPorId.get(String(relacion.rel))
            )
            .filter(Boolean)
            .map(ruta => [ruta.id, ruta])
        ).values()
      ];

      const cabina = p.shelter === 'yes';

      if (asociadas.length === 0 && !cabina) return [];

      const [lng, lat] = feature.geometry.coordinates;

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return [];
      }

      const nombreRegistrado = p.name || p['name:es'] || '';

      const etiquetasRutas = [
        ...new Set(asociadas.map(ruta => ruta.nombre))
      ];

      const referencias = [
        ...new Set(asociadas.map(ruta => ruta.ref))
      ];

      return [{
        id: p['@id'] || `${lat}-${lng}`,
        posicion: [lat, lng],
        nombre: nombreRegistrado || 'Parada de bus',
        tieneNombre: Boolean(nombreRegistrado),
        rutas: etiquetasRutas,
        cabina,
        color: cabina
          ? COLOR_CABINA
          : referencias.length === 1
            ? colorPorLinea.get(referencias[0])
            : '#263238'
      }];
    });

      // Extraer plataformas de transporte con geometría de polígono.
    const plataformas = elementos.flatMap(feature => {
      const p = feature.properties || {};

      if (
        p.public_transport !== 'platform' ||
        feature.geometry?.type !== 'Polygon'
      ) {
        return [];
      }

      const relaciones = Array.isArray(p['@relations'])
        ? p['@relations']
        : [];

      const asociadas = [
        ...new Map(
          relaciones
            .map(relacion =>
              rutasPorId.get(String(relacion.rel))
            )
            .filter(Boolean)
            .map(ruta => [ruta.id, ruta])
        ).values()
      ];

      if (asociadas.length === 0) return [];

      // GeoJSON: [longitud, latitud].
      // Leaflet: [latitud, longitud].
      const posiciones = feature.geometry.coordinates.map(anillo =>
        anillo.map(([lng, lat]) => [lat, lng])
      );

      const referencias = [
        ...new Set(asociadas.map(ruta => ruta.ref))
      ];

      const etiquetasRutas = [
        ...new Set(asociadas.map(ruta => ruta.nombre))
      ];

      const cabina = p.shelter === 'yes';

      return [{
        id: p['@id'] || feature.id,
        nombre: p.name || 'Plataforma de bus',
        posiciones,
        rutas: etiquetasRutas,
        cabina,
        color: cabina
          ? COLOR_CABINA
          : referencias.length === 1
            ? colorPorLinea.get(referencias[0])
            : '#263238'
      }];
    });

    const leyendaRutas = [...grupos.values()].map(grupo => {
      const direcciones = grupo.nombres
        .map(nombre => nombre.replace(/^\s*L\s*\d+\s*/i, ''))
        .filter(Boolean);

      return {
        ref: grupo.ref,
        color: colorPorLinea.get(grupo.ref),
        nombre: direcciones.length > 0
          ? `${grupo.ref} · ${[...new Set(direcciones)].join(' / ')}`
          : grupo.ref,
        muestra: 'linea'
      };
    });

    const hayCabinas = plataformas.some(plataforma => plataforma.cabina)
      || paradas.some(parada => parada.cabina);
    const leyendaCabinas = hayCabinas
      ? [{
          ref: 'cabinas-transporte',
          color: COLOR_CABINA,
          nombre: 'Cabinas de Transporte',
          muestra: 'area'
        }]
      : [];

    const leyenda = [...leyendaRutas, ...leyendaCabinas];

    const posiciones = rutas.flatMap(ruta =>
      ruta.caminos.flat()
    );

    return {
      rutas,
      paradas,
      plataformas,
      leyenda,
      posiciones,
      sinNombre: paradas.filter(p => !p.tieneNombre).length,
      incompletas: rutas.filter(r => r.fixme).length
    };
  }, [geojson]);

  return (
    <section className="panel panel-mapa-real">
      <h2>Mapa de Loja - Rutas del transporte SITU</h2>

      {cargando && (
        <p className="estado-rutas">Cargando recorridos de OpenStreetMap...</p>
      )}

      {error && (
        <p className="error-rutas">
          Error al cargar las rutas: {error}
        </p>
      )}

      <div className="mapa-openstreetmap">
        <MapContainer
          center={CENTRO_LOJA}
          zoom={13}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {geojson && (
            <>
              <AjustarVista posiciones={datosMapa.posiciones} />

              {/* Recorridos de las relaciones de autobús */}
              {datosMapa.rutas.map(ruta => (
                <Polyline
                  key={`ruta-${ruta.id}`}
                  positions={
                    ruta.caminos.length === 1
                      ? ruta.caminos[0]
                      : ruta.caminos
                  }
                  pathOptions={{
                    color: ruta.color,
                    weight: 4,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round'
                  }}
                >
                  <Tooltip sticky>
                    <strong>{ruta.nombre}</strong>
                    {ruta.desde && ruta.hasta && (
                      <div>{ruta.desde} → {ruta.hasta}</div>
                    )}
                    {ruta.fixme && (
                      <div>Recorrido pendiente de revisión en OSM</div>
                    )}
                    {ruta.caminos.length > 1 && (
                      <div>Tramos separados en OpenStreetMap</div>
                    )}
                  </Tooltip>
                </Polyline>
              ))}

              {/* Plataformas de transporte representadas mediante polígonos */}
              {datosMapa.plataformas.map(plataforma => (
                <Polygon
                  key={`plataforma-${plataforma.id}`}
                  positions={plataforma.posiciones}
                  pathOptions={{
                    color: plataforma.color,
                    weight: 2,
                    fillColor: plataforma.color,
                    fillOpacity: 0.25
                  }}
                >
                  <Tooltip sticky>
                    <strong>{plataforma.nombre}</strong>
                    <div>{plataforma.cabina ? 'Cabina de transporte' : 'Plataforma de transporte'}</div>
                    <div>
                      Rutas: {plataforma.rutas.join(', ')}
                    </div>
                  </Tooltip>
                </Polygon>
              ))}

              {/* Paradas asociadas a las relaciones de transporte */}
              {datosMapa.paradas.map(parada => (
                <CircleMarker
                  key={`parada-${parada.id}`}
                  center={parada.posicion}
                  radius={6}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2,
                    fillColor: parada.color,
                    fillOpacity: 1
                  }}
                >
                  <Tooltip
                    direction="top"
                    offset={[0, -7]}
                    className="tooltip-parada"
                  >
                    <strong>{parada.nombre}</strong>
                    {parada.cabina && <div>Cabina de transporte</div>}
                    {parada.rutas.length > 0 && (
                      <div>
                        Rutas: {parada.rutas.join(', ')}
                      </div>
                    )}
                  </Tooltip>
                </CircleMarker>
              ))}
            </>
          )}
          {/* Buses en movimiento en tiempo real */}
          {(flota?.unidades ?? []).map((unidad) => {
            const [
              unidadId,
              rutaId,
              lat,
              lng,
              velocidad,
              detenido
            ] = unidad;

            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
              return null;
            }

            const nombreRuta =
              NOMBRES_RUTAS_SIMULADAS[rutaId] ?? `Ruta ${rutaId}`;

            return (
              <CircleMarker
                key={`bus-${unidadId}`}
                center={[lat, lng]}
                radius={9}
                pathOptions={{
                  color: '#ffffff',
                  weight: 2,
                  fillColor: detenido ? '#D32F2F' : '#1565C0',
                  fillOpacity: 1
                }}
              >
                <Popup>
                  <strong>Bus {unidadId}</strong>
                  <div>Ruta: {nombreRuta}</div>
                  <div>Velocidad: {velocidad.toFixed(1)} km/h</div>
                  <div>
                    Estado: {detenido ? 'Detenido' : 'En movimiento'}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Leyenda de las líneas */}
      <div className="leyenda-rutas" aria-label="Leyenda del mapa">
        {datosMapa.leyenda.map(item => (
          <div className="leyenda-ruta" key={item.ref}>
            <span
              className={item.muestra === 'area' ? 'leyenda-cabina-muestra' : 'leyenda-ruta-muestra'}
              style={{ backgroundColor: item.color, borderColor: item.color }}
            />
            <span>{item.nombre}</span>
          </div>
        ))}
      </div>

      {geojson && (
        <p className="nota-rutas">
          {datosMapa.rutas.length} recorridos registrados ·{' '}
          {datosMapa.paradas.length} puntos registrados ·{' '}
          {datosMapa.sinNombre} puntos sin nombre registrado.
          {datosMapa.incompletas > 0 &&
            ` ${datosMapa.incompletas} recorridos tienen observaciones pendientes en OpenStreetMap.`}
        </p>
      )}

      <p className="nota-rutas">
        Datos de OpenStreetMap. Los recorridos reflejan la información
        disponible en el momento de la consulta y pueden contener
        relaciones incompletas.
      </p>
    </section>
  );
}