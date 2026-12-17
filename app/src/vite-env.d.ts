/// <reference types="vite/client" />

declare module 'virtual:pwa-register' {
  export interface RegisterSWOptions {
    immediate?: boolean;
  }
  export function registerSW(options?: RegisterSWOptions): (reloadPage?: boolean) => void;
}

interface GoogleCharts {
  charts: {
    load: (version: string, options: { packages: string[] }) => void;
    setOnLoadCallback: (cb: () => void) => void;
  };
  visualization: {
    DataTable: new (json?: unknown) => unknown;
    LineChart: new (el: HTMLElement) => {
      draw: (data: unknown, options: Record<string, unknown>) => void;
    };
  };
}

declare const google: GoogleCharts;