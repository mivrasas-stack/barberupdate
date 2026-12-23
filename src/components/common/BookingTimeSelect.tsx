import React, {useEffect, useState} from 'react';
import {getAvailabilitySlots, isLiveBackend} from '../../services/liveBackend';
import {formatTime} from '../../utils/formatters';

type Props = {
  tenant: string;
  barber: string;
  service: string;
  date: string;
  value: string;
  onChange: (time: string) => void;
  fallback: string[];
};

export function BookingTimeSelect({tenant, barber, service, date, value, onChange, fallback}: Props) {
  const [times, setTimes] = useState<string[]>([]);
  const [message, setMessage] = useState('Consultando horarios…');
  useEffect(() => {
    if (!isLiveBackend) return;
    let current = true;
    setTimes([]);
    if (!tenant || !barber || !service || !date) {
      setMessage('Elige fecha, servicio y barbero');
      return;
    }
    setMessage('Consultando horarios…');
    getAvailabilitySlots(tenant, barber, service, date).then(slots => {
      if (!current) return;
      setTimes(slots);
      setMessage(slots.length ? 'Selecciona la hora' : 'Sin horarios disponibles');
    }).catch(() => {
      if (current) setMessage('Error al consultar horarios');
    });
    return () => { current = false; };
  }, [tenant, barber, service, date]);

  const options = isLiveBackend ? times : fallback;
  return (
    <select required aria-label="Hora de inicio" value={options.includes(value) ? value : ''}
      onChange={event => onChange(event.target.value)}
      className="w-full rounded-lg border border-[#2a2a2a] bg-[#181818] px-3 py-2 text-white">
      <option value="" disabled>{message}</option>
      {options.map(time => <option key={time} value={time}>{formatTime(time)}</option>)}
    </select>
  );
}
