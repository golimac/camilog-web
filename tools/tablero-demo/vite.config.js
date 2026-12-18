// Compila el demo del Tablero a lab/dashboard/demo/. Uso: npm run demo (desde esta carpeta, con las dependencias de package.json).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url))
const falso = aqui('./demo/firebase-demo.js')
export default defineConfig({
  root: aqui('.'),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { 'firebase/app': falso, 'firebase/auth': falso, 'firebase/firestore': falso } },
  build: { outDir: aqui('../../lab/dashboard/demo'), emptyOutDir: true, assetsDir: 'assets' },
})
