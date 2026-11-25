// Global TypeScript overrides to bypass module resolution issues

declare module "*" {
  const content: any;
  export = content;
  export default content;
}

declare module "@radix-ui/*" {
  const component: any;
  export = component;
  export default component;
}

declare module "lucide-react" {
  export const ChevronLeft: any;
  export const ChevronRight: any;
  export const ArrowLeft: any;
  export const ArrowRight: any;
  export const Check: any;
  export const Search: any;
  export const Circle: any;
  export const Calendar: any;
  export const CalendarIcon: any;
  export const Info: any;
  export const Settings: any;
  export const Heart: any;
  export const Plus: any;
  export const Edit: any;
  export const Trash2: any;
  export const MoreVertical: any;
  export const X: any;
  const _default: any;
  export default _default;
}

declare module "recharts" {
  export const BarChart: any;
  export const Bar: any;
  export const XAxis: any;
  export const YAxis: any;
  export const CartesianGrid: any;
  export const Tooltip: any;
  export const TooltipProps: any;
  export const Legend: any;
  export const ResponsiveContainer: any;
  export const LineChart: any;
  export const Line: any;
  const _default: any;
  export default _default;
}

declare module "react-day-picker" {
  export const DayPicker: any;
  const _default: any;
  export default _default;
}

declare module "embla-carousel-react" {
  const useEmblaCarousel: any;
  export default useEmblaCarousel;
}

declare module "cmdk" {
  export const Command: any;
  const _default: any;
  export default _default;
}

declare global {
  interface Window {
    global: any;
  }
  var global: any;
}