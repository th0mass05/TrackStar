import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'SUPABASE_');
  const url = env.SUPABASE_URL ?? '';
  const key = env.SUPABASE_PUBLISHABLE_KEY ?? '';
  if (mode !== 'test') {
    if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (see README.md).');
    if (!key.startsWith('sb_publishable_')) {
      throw new Error('SUPABASE_PUBLISHABLE_KEY must be the publishable key: it is sent to the browser.');
    }
  }
  return {
    plugins: [react()],
    // Only these two values reach the browser. Don't set envPrefix to
    // SUPABASE_: that would publish the secret key as well.
    define: {
      __SUPABASE_URL__: JSON.stringify(url),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(key),
    },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
