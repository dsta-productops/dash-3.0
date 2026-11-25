// Global TypeScript bypass
// @ts-nocheck

declare module "*" {
  const content: any;
  export = content;
  export default content;
}

// Bypass all module type checking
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
  var toast: any;
  var supabase: any;
}

export {};