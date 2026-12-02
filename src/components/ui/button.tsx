import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[12.5px] font-medium transition-[background-color,border-color,color,transform] duration-150 disabled:pointer-events-none disabled:opacity-45 active:translate-y-px [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-canvas hover:bg-white/90 border border-transparent",
        secondary:
          "border border-hairline-strong bg-surface-2 text-ink hover:border-white/25 hover:bg-surface-3",
        ghost: "text-muted hover:bg-white/[0.05] hover:text-ink",
        outline: "border border-hairline-strong bg-transparent text-ink hover:bg-white/[0.04]",
        danger:
          "border border-critical/40 bg-critical/10 text-critical hover:border-critical/60 hover:bg-critical/15",
        grounded:
          "border border-grounded/40 bg-grounded/12 text-[#a5a6ff] hover:border-grounded/70 hover:bg-grounded/20",
      },
      size: {
        sm: "h-7 px-2.5 text-[11.5px]",
        md: "h-8.5 px-3.5",
        lg: "h-10 px-5 text-[13px]",
        icon: "size-8",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, ...props },
  ref,
) {
  const Component = asChild ? Slot : "button";
  return <Component ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});

export { Button, buttonVariants };
