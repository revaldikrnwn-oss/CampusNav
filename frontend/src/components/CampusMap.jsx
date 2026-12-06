import { Fragment, useEffect } from 'react';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents
} from 'react-leaflet';
import L from 'leaflet';

const DEMO_CENTER = [-2.0785, 106.079];

const buildingIcon = L.divIcon({
  className: 'building-pin-wrap',
  html: '<span class="building-pin"><i></i></span>',
  iconSize: [32, 38],
  iconAnchor: [16, 34]
});

function MapClick({ onPick }) {
  useMapEvents({
    click(event) {
      if (onPick) onPick(event.latlng);
    }
  });
  return null;
}

function Recenter({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, Math.max(map.getZoom(), 17), { duration: 0.7 });
  }, [map, position]);
  return null;
}

export default function CampusMap({
  buildings = [],
  rooms = [],
  location,
  selectedRoom,
  onSelectRoom,
  onSelectBuilding,
  routeTarget,
  onPick
}) {
  const destination = routeTarget
    ? [Number(routeTarget.latitude), Number(routeTarget.longitude)]
    : null;

  return (
    <MapContainer center={DEMO_CENTER} zoom={17} scrollWheelZoom className="campus-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClick onPick={onPick} />
      <Recenter position={location ? [location.latitude, location.longitude] : null} />
      {buildings.map((building) => (
        <Fragment key={`building-${building.id}`}>
          {building.boundary && (
            <GeoJSON
              key={`boundary-${building.id}-${JSON.stringify(building.boundary)}`}
              data={building.boundary}
              style={{ color: '#1e3a8a', weight: 2, fillColor: '#0284c7', fillOpacity: 0.12 }}
              eventHandlers={{ click: () => onSelectBuilding?.(building) }}
            />
          )}
          <Marker
            position={[Number(building.latitude), Number(building.longitude)]}
            icon={buildingIcon}
            eventHandlers={{ click: () => onSelectBuilding?.(building) }}
          >
            <Tooltip direction="top">{building.nama_gedung}</Tooltip>
          </Marker>
        </Fragment>
      ))}
      {rooms.map((room) => (
        <CircleMarker
          key={`room-${room.id}`}
          center={[Number(room.latitude), Number(room.longitude)]}
          radius={selectedRoom?.id === room.id ? 9 : 6}
          pathOptions={{
            color: '#ffffff',
            weight: 2,
            fillColor: selectedRoom?.id === room.id ? '#f97316' : '#0284c7',
            fillOpacity: 1
          }}
          eventHandlers={{ click: () => onSelectRoom(room) }}
        >
          <Tooltip direction="top">{room.nama_ruangan} · {room.kode_ruangan}</Tooltip>
        </CircleMarker>
      ))}
      {location && (
        <CircleMarker
          center={[location.latitude, location.longitude]}
          radius={8}
          pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
        >
          <Tooltip direction="top">Lokasi Anda</Tooltip>
        </CircleMarker>
      )}
      {location && destination && (
        <Polyline
          positions={[[location.latitude, location.longitude], destination]}
          pathOptions={{ color: '#f97316', weight: 5, dashArray: '9 10', opacity: 0.9 }}
        />
      )}
    </MapContainer>
  );
}
