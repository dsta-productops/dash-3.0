// Global type overrides to resolve import/export compatibility issues

declare module "react" {
  export * from "react/index";
  export { default } from "react/index";
}

declare module "react-router-dom" {
  export * from "react-router-dom/dist/index";
  export { default } from "react-router-dom/dist/index";
}

declare module "sonner" {
  export * from "sonner/dist/index";
  export { default } from "sonner/dist/index";
}

declare module "lucide-react" {
  export * from "lucide-react/dist/esm/index";
  export { default } from "lucide-react/dist/esm/index";
}

declare module "date-fns" {
  export * from "date-fns/index";
  export { default } from "date-fns/index";
}

declare module "qrcode.react" {
  export * from "qrcode.react/lib/index";
  export { default } from "qrcode.react/lib/index";
}

declare module "recharts" {
  export * from "recharts/es6/index";
  export { default } from "recharts/es6/index";
}

declare module "uuid" {
  export * from "uuid/dist/index";
  export { default } from "uuid/dist/index";
}