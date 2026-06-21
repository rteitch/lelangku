import { createContext, useContext, useState, useEffect } from 'react';

const LiteModeContext = createContext(null);

export function LiteModeProvider({ children }) {
  const [isLiteMode, setIsLiteMode] = useState(() => {
    return localStorage.getItem('lelangku_lite_mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('lelangku_lite_mode', isLiteMode.toString());
    if (isLiteMode) {
      document.documentElement.classList.add('lite-mode');
    } else {
      document.documentElement.classList.remove('lite-mode');
    }
  }, [isLiteMode]);

  const toggleLiteMode = () => setIsLiteMode((prev) => !prev);

  return (
    <LiteModeContext.Provider value={{ isLiteMode, toggleLiteMode }}>
      {children}
    </LiteModeContext.Provider>
  );
}

export function useLiteMode() {
  const ctx = useContext(LiteModeContext);
  if (!ctx) throw new Error('useLiteMode must be used within LiteModeProvider');
  return ctx;
}