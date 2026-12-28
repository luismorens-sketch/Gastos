import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { vigilarVersiones } from './actualizar';
import './estilos.css';

vigilarVersiones();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
