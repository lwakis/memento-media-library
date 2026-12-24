/// <reference types="vite/client" />

declare const __APP_VERSION__: string
declare const __BUILD_DATE__: string

/* minimal Node types for audit tests that read source files */
declare const process: { cwd(): string }
declare module 'node:fs' {
  export function readFileSync(path: string | URL, encoding: string): string
}
