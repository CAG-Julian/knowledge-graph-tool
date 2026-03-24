import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url'; // Using node:url for consistency

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on mode (development, production)
  // The empty string prefix '' for loadEnv allows loading variables without the VITE_ prefix.
  // 'process.cwd()' is used to get the current working directory where Vite is running.
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./', import.meta.url)),
      },
    },
    define: {
      // Prioritize GEMINI_API_KEY, then fallback to API_KEY.
      // If neither is found, it defaults to an empty string.
      // The application code (geminiService.ts) already handles an empty/missing API_KEY.
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY || env.API_KEY || ''),
    },
  };
});
