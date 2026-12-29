import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { IS_DESKTOP } from './desktop/bridge';

if (IS_DESKTOP) document.documentElement.dataset.desktop = 'true';
createRoot(document.getElementById('root')!).render(<App />);
