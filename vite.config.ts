import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { fileURLToPath, URL } from 'node:url'

function localApiDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'local-api-dev-plugin',
    configureServer(server) {
      for (const [k, v] of Object.entries(env)) {
        if (v !== undefined && process.env[k] === undefined) {
          process.env[k] = v;
        }
      }

      server.middlewares.use('/api/delete-account', async (req, res, next) => {
        try {
          const chunks: Buffer[] = [];
          await new Promise<void>((resolve, reject) => {
            req.on('data', (chunk: Buffer) => chunks.push(chunk));
            req.on('end', () => resolve());
            req.on('error', reject);
          });

          const rawBody = Buffer.concat(chunks).toString('utf8');
          const adaptedReq: any = req;
          adaptedReq.body = rawBody ? JSON.parse(rawBody) : {};

          const adaptedRes: any = {
            setHeader: (name: string, value: string) => res.setHeader(name, value),
            status: (code: number) => {
              res.statusCode = code;
              return adaptedRes;
            },
            json: (payload: unknown) => {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(payload));
              return adaptedRes;
            },
            end: (data?: any) => {
              res.end(data);
              return adaptedRes;
            },
          };

          const mod = await server.ssrLoadModule('/api/delete-account.ts');
          await mod.default(adaptedReq, adaptedRes);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

// https://vite.dev/config/ - updated
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
  plugins: [react(), localApiDevPlugin(env)],
  server: {
    host: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
          }
        },
      },
    },
  },
};
})
