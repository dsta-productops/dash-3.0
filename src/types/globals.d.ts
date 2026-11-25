
// React and React DOM
declare module "react" {
  import * as React from "react";
  export = React;
  export as namespace React;
}

declare module "react-dom" {
  import * as ReactDOM from "react-dom";
  export = ReactDOM;
  export as namespace ReactDOM;
}

declare module "react-dom/client" {
  import * as ReactDOMClient from "react-dom/client";
  export = ReactDOMClient;
  export as namespace ReactDOMClient;
}

// React Router DOM
declare module "react-router-dom" {
  import * as ReactRouterDOM from "react-router-dom";
  export = ReactRouterDOM;
  export as namespace ReactRouterDOM;
}

// Sonner
declare module "sonner" {
  import * as Sonner from "sonner";
  export = Sonner;
  export as namespace Sonner;
}

// Date-fns
declare module "date-fns" {
  import * as DateFns from "date-fns";
  export = DateFns;
  export as namespace DateFns;
}

// Recharts
declare module "recharts" {
  import * as Recharts from "recharts";
  export = Recharts;
  export as namespace Recharts;
}

// Lucide React
declare module "lucide-react" {
  import * as LucideReact from "lucide-react";
  export = LucideReact;
  export as namespace LucideReact;
}

// React Day Picker
declare module "react-day-picker" {
  import * as ReactDayPicker from "react-day-picker";
  export = ReactDayPicker;
  export as namespace ReactDayPicker;

  export interface DateRange {
    from: Date;
    to?: Date;
  }
}

// UUID
declare module "uuid" {
  import * as UUID from "uuid";
  export = UUID;
  export as namespace UUID;
}

// QR Code React
declare module "qrcode.react" {
  import * as QRCodeReact from "qrcode.react";
  export = QRCodeReact;
  export as namespace QRCodeReact;
}

// Lovable Tagger
declare module "lovable-tagger" {
  export function componentTagger(): any;
}
