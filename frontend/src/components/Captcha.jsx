import { useState, useEffect } from 'react';

const OPERATIONS = [
  { q: 'Berapa 3 + 7?', a: '10' },
  { q: 'Berapa 5 × 4?', a: '20' },
  { q: 'Berapa 15 - 8?', a: '7' },
  { q: 'Berapa 12 ÷ 3?', a: '4' },
  { q: 'Berapa 6 + 9?', a: '15' },
  { q: 'Berapa 8 × 3?', a: '24' },
  { q: 'Berapa 20 - 11?', a: '9' },
  { q: 'Berapa 25 ÷ 5?', a: '5' },
  { q: 'Berapa 7 + 6?', a: '13' },
  { q: 'Berapa 4 × 7?', a: '28' },
  { q: 'Berapa 18 - 9?', a: '9' },
  { q: 'Berapa 30 ÷ 6?', a: '5' },
  { q: 'Berapa 2 + 11?', a: '13' },
  { q: 'Berapa 9 × 2?', a: '18' },
  { q: 'Berapa 16 - 7?', a: '9' },
];

export default function Captcha({ onVerify, resetKey }) {
  const [challenge, setChallenge] = useState(null);
  const [answer, setAnswer] = useState('');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const c = OPERATIONS[Math.floor(Math.random() * OPERATIONS.length)];
    setChallenge(c);
    setAnswer('');
    setVerified(false);
    setError('');
  }, [resetKey]);

  function handleCheck() {
    if (!challenge) return;
    if (answer.trim() === challenge.a) {
      setVerified(true);
      setError('');
      onVerify(true);
    } else {
      setError('Jawaban salah, coba lagi');
      const c = OPERATIONS[Math.floor(Math.random() * OPERATIONS.length)];
      setChallenge(c);
      setAnswer('');
      onVerify(false);
    }
  }

  if (verified) {
    return (
      <div className="flex items-center gap-2 text-sm text-success-600 bg-success-50 p-3 rounded-lg">
        <span>✅</span>
        <span className="font-medium">Verifikasi berhasil</span>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
      <label className="text-sm font-medium text-gray-700 mb-2 block">
        🔒 Verifikasi Anti-Bot
      </label>
      <p className="text-sm text-gray-600 mb-2">{challenge?.q}</p>
      <div className="flex gap-2">
        <input
          type="text"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
          className="input-field text-sm py-2 flex-1"
          placeholder="Jawaban Anda"
          autoComplete="off"
        />
        <button onClick={handleCheck} className="btn-primary btn-sm text-sm px-4">
          Verifikasi
        </button>
      </div>
      {error && <p className="text-xs text-danger-500 mt-1">{error}</p>}
    </div>
  );
}