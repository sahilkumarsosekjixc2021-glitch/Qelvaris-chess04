import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
// Vite 8 bundles with Rolldown, so chunks are grouped with `codeSplitting` (not the old manualChunks).
// Vendor libraries get their own files: they rarely change, so returning visitors reuse them
// from the browser cache after every deploy, and the first page loads less code.
export default defineConfig(({ mode }) => {
  // Bina VITE_ wale variables (jaise LICHESS_EXPLORER_TOKEN) bhi .env / .env.local se padho.
  // Token sirf is dev server me rehta hai, browser ke code me nahi jaata.
  const env = loadEnv(mode, process.cwd(), '')
  const token = env.LICHESS_EXPLORER_TOKEN

  return {
    plugins: [react()],

    // LOCAL TEST ONLY: `npm run dev` me /api/explorer ko Lichess tak pahunchata hai (token ke saath).
    // Production build me ye proxy nahi chalta; wahan alag server function chahiye.
    server: {
      proxy: {
        '/api/explorer': {
          target: 'https://explorer.lichess.org',
          changeOrigin: true,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          rewrite: (path) => {
            const q = new URL(path, 'http://x').searchParams
            const db = q.get('db') === 'masters' ? 'masters' : 'lichess'
            const p = new URLSearchParams({ fen: q.get('fen') || '', moves: '3', topGames: '0', recentGames: '0' })
            if (db === 'lichess') {
              p.set('variant', 'standard')
              p.set('speeds', 'blitz,rapid,classical')
              p.set('ratings', '1000,1200,1400,1600,1800,2000,2200,2500')
            }
            return `/${db}?${p}`
          },
        },
      },
    },

    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
              { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
              { name: 'chess', test: /node_modules[\\/]chess\.js[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
  }
})