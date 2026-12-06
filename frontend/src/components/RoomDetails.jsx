import { useEffect, useState } from 'react';
import { api } from '../api';

export default function RoomDetails({ room, onClose, onNavigate }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setDetail(null);
    setError('');
    api(`/rooms/${room.id}`)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => { active = false; };
  }, [room.id]);

  return (
    <section className="detail-card" aria-label="Detail ruangan">
      <button className="icon-button detail-close" onClick={onClose} aria-label="Tutup detail">×</button>
      {room.foto_url && (
        <img className="detail-photo" src={room.foto_url} alt={room.nama_ruangan} />
      )}
      <div className="detail-body">
        <span className="eyebrow">{room.nama_kategori || 'Direktori ruangan'}</span>
        <h2>{room.nama_ruangan}</h2>
        <p className="room-code">{room.kode_ruangan}</p>
        <div className="detail-facts">
          <span><b>Gedung</b>{room.nama_gedung}</span>
          <span><b>Lantai</b>{room.lantai}</span>
          <span><b>Operasional</b>{room.jam_operasional || 'Belum tersedia'}</span>
        </div>
        {room.deskripsi && <p className="detail-description">{room.deskripsi}</p>}
        {error && <p className="form-error">{error}</p>}
        {detail && (
          <div className="schedule-section">
            <h3>Jadwal mata kuliah</h3>
            {detail.schedules.length ? (
              <div className="schedule-list">
                {detail.schedules.map((schedule) => (
                  <div className="schedule-row" key={schedule.id}>
                    <span><b>{schedule.nama_mk}</b><small>{schedule.kode_mk} · {schedule.hari}</small></span>
                    <time>{String(schedule.jam_mulai).slice(0, 5)}–{String(schedule.jam_selesai).slice(0, 5)}</time>
                  </div>
                ))}
              </div>
            ) : <p className="muted">Belum ada jadwal terdaftar.</p>}
          </div>
        )}
        <button className="primary-button detail-route" onClick={() => onNavigate(room)}>
          Arahkan ke ruangan
        </button>
      </div>
    </section>
  );
}
