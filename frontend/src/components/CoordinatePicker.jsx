import CampusMap from './CampusMap';

export default function CoordinatePicker({ latitude, longitude, onChange }) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const marker = Number.isFinite(lat) && Number.isFinite(lng) ? [{ latitude: lat, longitude: lng }] : [];
  return (
    <div className="coordinate-picker">
      <CampusMap
        rooms={marker}
        onPick={(point) => onChange({ latitude: point.lat.toFixed(8), longitude: point.lng.toFixed(8) })}
      />
      <span>Klik peta untuk memilih titik koordinat.</span>
    </div>
  );
}
