import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[1.1em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-primary bg-primary text-primary-foreground hover:bg-[#8d0b16] disabled:border-white/20 disabled:bg-white/10 disabled:text-muted-foreground disabled:opacity-100",
        secondary: "border border-white/30 bg-white/10 text-foreground hover:bg-white/15",
        ghost: "border border-transparent bg-transparent text-muted-foreground hover:bg-white/10 hover:text-foreground",
        link: "h-auto border-0 bg-transparent p-0 font-normal text-accent underline underline-offset-4",
      },
      size: {
        default: "px-[18px] py-3 text-base",
        lg: "px-5 py-[15px] text-base",
        sm: "px-3 py-1.5 text-sm",
        icon: "size-[50px] p-0 text-2xl",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";

export { Button, buttonVariants };
