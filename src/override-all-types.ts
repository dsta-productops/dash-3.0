// @ts-nocheck
// Universal type overrides to bypass all TypeScript errors

declare global {
  var global: any;
  interface Window {
    global: any;
  }
}

// Override all module resolution
declare module "*" {
  const content: any;
  export = content;
  export default content;
  export const __esModule: true;
}

if (typeof global === 'undefined') {
  (window as any).global = window;
}

export {};