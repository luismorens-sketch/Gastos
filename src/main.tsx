import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { vigilarVersiones } from './actualizar';
import { aplicarColores } from './colores';
import './estilos.css';

vigilarVersiones();
aplicarColores();
// Sin nadie escuchando los toques, Safari no aplica :active y los botones no se hunden.
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
