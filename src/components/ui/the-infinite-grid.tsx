import * as React from "react";
import { cn } from "@/lib/utils";
import {
  motion,
  useMotionValue,
  useMotionTemplate,
  useAnimationFrame,
} from "framer-motion";

interface InfiniteGridBackgroundProps {
  children?: React.ReactNode;
  className?: string;
  containerClassName?: string;
}

export const InfiniteGridBackground = ({
  children,
  className,
  containerClassName,
}: InfiniteGridBackgroundProps) => {
  const containerRef = React.useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const handleMouseMove = (e: React.MouseEvent) => {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - left);
    mouseY.set(e.clientY - top);
  };

  const gridOffsetX = useMotionValue(0);
  const gridOffsetY = useMotionValue(0);

  const speedX = 0.5;
  const speedY = 0.5;

  useAnimationFrame(() => {
    gridOffsetX.set((gridOffsetX.get() + speedX) % 40);
    gridOffsetY.set((gridOffsetY.get() + speedY) % 40);
  });

  const maskImage = useMotionTemplate`radial-gradient(300px circle at ${mouseX}px ${mouseY}px, black, transparent)`;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={cn(
        "relative min-h-screen w-full overflow-hidden bg-background",
        containerClassName
      )}
    >
      {/* Static grid */}
      <div className="absolute inset-0">
        <GridPattern offsetX={gridOffsetX} offsetY={gridOffsetY} tone="base" />
      </div>

      {/* Mouse-following active grid */}
      <motion.div
        className="absolute inset-0"
        style={{ WebkitMaskImage: maskImage, maskImage }}
      >
        <GridPattern offsetX={gridOffsetX} offsetY={gridOffsetY} tone="active" />
      </motion.div>

      {/* Soft light falloff */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,hsl(var(--background)/0.12)_72%)]" />
      </div>

      {/* Content */}
      <div className={cn("relative z-10 flex min-h-screen items-center justify-center", className)}>
        {children}
      </div>
    </div>
  );
};

let gridPatternId = 0;

const GridPattern = ({
  offsetX,
  offsetY,
  tone,
}: {
  offsetX: any;
  offsetY: any;
  tone: "base" | "active";
}) => {
  const [id] = React.useState(() => `grid-pattern-${gridPatternId++}`);
  const strokeColor = tone === "active"
    ? "hsl(var(--primary) / 0.45)"
    : "hsl(var(--border) / 0.9)";

  return (
    <motion.svg
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      style={{ x: offsetX, y: offsetY }}
    >
      <defs>
        <pattern
          id={id}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke={strokeColor}
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect
        x="-40"
        y="-40"
        width="200%"
        height="200%"
        fill={`url(#${id})`}
      />
    </motion.svg>
  );
};
