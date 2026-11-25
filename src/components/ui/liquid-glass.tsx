import React from "react";

interface LiquidGlassProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export const LiquidGlassFilter: React.FC = () => (
  <svg className="absolute w-0 h-0" aria-hidden="true">
    <defs>
      <filter id="liquid-glass" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
        <feColorMatrix
          in="blur"
          type="matrix"
          values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
          result="liquid"
        />
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.01 0.01"
          numOctaves="3"
          seed="2"
          result="turbulence"
        />
        <feDisplacementMap
          in="liquid"
          in2="turbulence"
          scale="12"
          xChannelSelector="R"
          yChannelSelector="G"
          result="displaced"
        />
        <feComposite in="SourceGraphic" in2="displaced" operator="atop" />
      </filter>
    </defs>
  </svg>
);

export const LiquidGlass: React.FC<LiquidGlassProps> = ({
  children,
  className = "",
  style = {},
}) => {
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        boxShadow:
          "0 8px 32px rgba(0, 0, 0, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.4), inset 0 -1px 0 rgba(255, 255, 255, 0.1)",
        ...style,
      }}
    >
      {/* Frosted glass layer */}
      <div
        className="absolute inset-0 backdrop-blur-2xl bg-white/15"
        style={{ filter: "url(#liquid-glass)" }}
      />
      {/* Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
};
