import { useState, useEffect } from 'react';
import { getTimeRemaining, getUrgencyClass } from '../utils/format';
import { Clock } from 'lucide-react';

export default function CountdownTimer({ endTime, serverEndTime, compact = false }) {
  const [time, setTime] = useState(() => getTimeRemaining(serverEndTime || endTime));

  useEffect(() => {
    const target = serverEndTime || endTime;
    const timer = setInterval(() => {
      setTime(getTimeRemaining(target));
    }, 1000);
    return () => clearInterval(timer);
  }, [endTime, serverEndTime]);

  if (time.expired) {
    return (
      <div className="flex items-center gap-1 text-gray-400">
        <Clock className="w-4 h-4" />
        <span className="text-sm font-medium">Berakhir</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`flex items-center gap-1 ${getUrgencyClass(time.total)}`}>
        <Clock className="w-4 h-4" />
        <span className="text-sm font-mono font-semibold tabular-nums">{time.text}</span>
      </div>
    );
  }

  return (
    <div className={`${getUrgencyClass(time.total)}`}>
      <div className="flex items-center gap-1 mb-1">
        <Clock className="w-4 h-4" />
        <span className="text-xs uppercase tracking-wider">Sisa Waktu</span>
      </div>
      <div className="flex gap-2">
        {time.days > 0 && (
          <TimeBlock value={time.days} label="Hari" />
        )}
        <TimeBlock value={time.hours} label="Jam" />
        <TimeBlock value={time.minutes} label="Menit" />
        <TimeBlock value={time.seconds} label="Detik" />
      </div>
    </div>
  );
}

function TimeBlock({ value, label }) {
  return (
    <div className="flex flex-col items-center">
      <div className="bg-gray-900 text-white rounded-lg px-2.5 py-1.5 min-w-[44px] text-center">
        <span className="text-lg font-bold tabular-nums">{String(value).padStart(2, '0')}</span>
      </div>
      <span className="text-[10px] text-gray-500 mt-1 uppercase">{label}</span>
    </div>
  );
}