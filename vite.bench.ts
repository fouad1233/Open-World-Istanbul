import { mergeConfig } from 'vite';
import base from './vite.config.ts';
export default mergeConfig(base, { build: { rollupOptions: { input: { main: 'index.html', bench: 'bench.html' } } } });
