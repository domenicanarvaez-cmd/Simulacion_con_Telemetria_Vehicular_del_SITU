import { MapContainer, TileLayer } from 'react-leaflet';

// Coordenadas iniciales del centro de Loja, Ecuador.
const CENTRO_LOJA = [-3.99, -79.20];

/**
 * Muestra un mapa geográfico interactivo de Loja
 * utilizando las capas cartográficas de OpenStreetMap.
 */
export default function Mapa() {
  return (
    <section className="panel panel-mapa-real">
      <h2>Mapa de Loja - OpenStreetMap</h2>

      <div className="mapa-openstreetmap">
        <MapContainer
          center={CENTRO_LOJA}
          zoom={14}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        </MapContainer>
      </div>
    </section>
  );
}