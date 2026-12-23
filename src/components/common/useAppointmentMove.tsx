import React, {useRef, useState} from 'react';
import {useApp} from '../../context/AppContext';
import {isLiveBackend, moveAppointment, refreshLiveData} from '../../services/liveBackend';
import type {Appointment} from '../../types';
import {todayInBogota} from '../../utils/agendaDates';
import {formatTime} from '../../utils/formatters';

type Move = {appointment: Appointment; date: string; time: string};

export function useAppointmentMove(onMoved: (date: string) => void) {
  const {addToast} = useApp();
  const dragged = useRef<Appointment | null>(null);
  const [target, setTarget] = useState('');
  const [move, setMove] = useState<Move | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function canMove(appointment: Appointment) {
    return isLiveBackend && !saving && ['confirmed', 'pending'].includes(appointment.status);
  }

  function open(appointment: Appointment, date = appointment.date, time = appointment.startTime) {
    setError('');
    setMove({appointment, date, time});
  }

  function card(appointment: Appointment): React.HTMLAttributes<HTMLElement> {
    if (!canMove(appointment)) return {};
    return {
      draggable: true,
      title: 'Arrastra la cita a otra hora o ábrela para moverla',
      onDragStart(event) {
        dragged.current = appointment;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', appointment.id);
      },
      onDragEnd() {
        dragged.current = null;
        setTarget('');
      }
    };
  }

  function slot(date: string, time: string): React.HTMLAttributes<HTMLElement> {
    const key = date + time;
    return {
      style: target === key ? {boxShadow: 'inset 0 0 0 2px var(--gold-primary)', background: '#D9A32319'} : undefined,
      onDragOver(event) {
        if (!dragged.current) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setTarget(key);
      },
      onDragLeave(event) {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTarget('');
      },
      onDrop(event) {
        const appointment = dragged.current;
        if (!appointment) return;
        event.preventDefault();
        dragged.current = null;
        setTarget('');
        open(appointment, date, time);
      }
    };
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!move || saving) return;
    setSaving(true);
    setError('');
    try {
      await moveAppointment(move.appointment, move.date, move.time);
      setMove(null);
      onMoved(move.date);
      await refreshLiveData().then(
        () => addToast('Cita reprogramada para el ' + move.date + ' a las ' + formatTime(move.time), 'success'),
        () => addToast('Cita movida. Actualiza la agenda para ver el cambio.', 'error')
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo mover la cita.');
      void refreshLiveData().catch(() => {});
    } finally {
      setSaving(false);
    }
  }

  const dialog = move && (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <form role="dialog" aria-modal="true" aria-label="Mover cita" onSubmit={save}
        onKeyDown={event => { if (event.key === 'Escape' && !saving) setMove(null); }}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-white/15 bg-[#151515] p-6 text-sm text-white shadow-xl">
        <h2 className="text-lg font-bold">Mover cita</h2>
        <p>{move.appointment.customerName} · {move.appointment.serviceName}<br />
          <span className="text-neutral-400">Horario actual · {move.appointment.date} · {formatTime(move.appointment.startTime)}</span>
        </p>
        <label className="block">Nueva fecha
          <input autoFocus required type="date" min={todayInBogota()} value={move.date} disabled={saving}
            onChange={e => { setError(''); setMove({...move, date: e.target.value}); }}
            className="mt-1 block w-full rounded-xl border border-white/15 bg-neutral-900 p-3 [color-scheme:dark]" />
        </label>
        <label className="block">Nueva hora
          <input required type="time" value={move.time} disabled={saving}
            onChange={e => { setError(''); setMove({...move, time: e.target.value}); }}
            className="mt-1 block w-full rounded-xl border border-white/15 bg-neutral-900 p-3 [color-scheme:dark]" />
        </label>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
        <div className="flex justify-end gap-4">
          <button type="button" disabled={saving} onClick={() => setMove(null)}>Cancelar</button>
          <button disabled={saving || (move.date === move.appointment.date && move.time === move.appointment.startTime)}
            className="rounded-xl bg-[var(--gold-primary)] px-4 py-3 font-bold text-black disabled:opacity-40">
            {saving ? 'Guardando…' : 'Confirmar cambio'}
          </button>
        </div>
      </form>
    </div>
  );
  return {card, slot, dialog, canMove, open};
}
