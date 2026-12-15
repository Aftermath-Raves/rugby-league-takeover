import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    (<input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-xl border border-input bg-secondary/80 px-3 py-2 text-sm shadow-inner transition-colors placeholder:text-muted-foreground/75 hover:border-muted-foreground/60 focus-visible:border-accent focus-visible:bg-secondary disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props} />)
  );
})
Input.displayName = "Input"

export { Input }
