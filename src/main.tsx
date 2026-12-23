import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './touch.css';
import './app-shell.css';
import './guided.css';
import './difficulty.css';
import './version.css';
import './banqi.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
