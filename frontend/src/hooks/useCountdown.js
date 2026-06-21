import { useState, useEffect, useRef } from 'react';
import { getTimeRemaining } from '../utils/format';

export function useCountdown(endTime) {
  const [time, setTime] = useState(() => getTimeRemaining(endTime));
  const intervalRef = useRef(null);

  useEffect(() => {
    const update = () => {
      const t = getTimeRemaining(endTime);
      setTime(t);
      if (t.expired && intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };

    update();
    intervalRef.current = setInterval(update, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [endTime]);

  return time;
}

export default useCountdown;