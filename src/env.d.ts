declare namespace App {
  interface Locals {
    api: import('./server/api.ts').ApiRuntime;
    cfContext: { waitUntil(promise: Promise<unknown>): void };
  }
}

type Fetcher = { fetch: typeof fetch };
declare module 'cloudflare:workers' {
  export const env: Cloudflare.Env;
}
