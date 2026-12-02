/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AURA_REMOTE?: string;
  readonly VITE_PERF_DASHBOARD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
