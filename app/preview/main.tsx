import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App';

const el = document.getElementById('root');
createRoot(el as HTMLElement).render(<App />);
