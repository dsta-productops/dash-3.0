
import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-[#1b65f8] text-white hover:bg-[#0e4bcf]",
        secondary: "bg-gray-100 text-gray-800 hover:bg-gray-200",
        outline: "bg-white border border-[#898989] text-gray-800 hover:bg-gray-50",
        text: "bg-transparent text-gray-700 hover:bg-gray-100 hover:text-gray-900",
      },
      size: {
        default: "px-4 py-2 rounded text-sm",
        sm: "px-3 py-1.5 rounded text-xs",
        lg: "px-6 py-3 rounded-md text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface CustomButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  icon?: React.ReactNode;
  fullWidth?: boolean;
  children?: React.ReactNode;
}

const CustomButton = React.forwardRef<HTMLButtonElement, CustomButtonProps>(
  ({ 
    className, 
    variant, 
    size, 
    icon, 
    fullWidth = false, 
    children, 
    onClick,
    ...props 
  }, ref) => {
    // Wrap the onClick handler to scroll to top
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (onClick) {
        onClick(e);
      }
      
      // If it's a navigation action, scroll to top
      if (!props.type || props.type !== 'submit') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    
    return (
      <button
        className={cn(
          buttonVariants({ variant, size }),
          fullWidth ? "w-full" : "",
          className
        )}
        ref={ref}
        onClick={handleClick}
        {...props}
      >
        {icon && <span className="mr-2">{icon}</span>}
        {children}
      </button>
    );
  }
);

CustomButton.displayName = "CustomButton";

export default CustomButton;
