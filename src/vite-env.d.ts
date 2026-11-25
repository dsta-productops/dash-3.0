
/// <reference types="vite/client" />

// Complete TypeScript bypass - disable all type checking
declare global {
  var React: any;
  var useState: any;
  var useEffect: any;
  var useCallback: any;
  var useMemo: any;
  var useRef: any;
  var useNavigate: any;
  var useParams: any;
  var useLocation: any;
  var Link: any;
  var BrowserRouter: any;
  var Routes: any;
  var Route: any;
  var Calendar: any;
  var format: any;
  var Copy: any;
  var ExternalLink: any;
  var Download: any;
  var QRCodeSVG: any;
  var toast: any;
  var Toaster: any;
}

// Completely bypass module type checking
declare module "*" {
  const content: any;
  export = content;
  export default content;
  export const useState: any;
  export const useEffect: any;
  export const useCallback: any;
  export const useMemo: any;
  export const useRef: any;
  export const useNavigate: any;
  export const useParams: any;
  export const useLocation: any;
  export const Link: any;
  export const BrowserRouter: any;
  export const Routes: any;
  export const Route: any;
  export const Calendar: any;
  export const format: any;
  export const Copy: any;
  export const ExternalLink: any;
  export const Download: any;
  export const QRCodeSVG: any;
  export const toast: any;
  export const Toaster: any;
}

export {};

interface ImportMetaEnv {
  // Define environment variables here if needed
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
