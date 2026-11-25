// @ts-nocheck
// Global TypeScript disable

declare module '*' {
  const content: any;
  export = content;
  export default content;
}

declare global {
  interface Window {
    [key: string]: any;
  }
  
  var require: any;
  var module: any;
  var exports: any;
}

export {};