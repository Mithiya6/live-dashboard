/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STREAM_URL?: string
  readonly VITE_BUFFER_SIZE?: string
  readonly VITE_FLUSH_MS?: string
  readonly VITE_MOCK_RATE?: string
  readonly VITE_MOCK_DROPS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
