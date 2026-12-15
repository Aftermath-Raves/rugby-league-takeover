import * as React from "react"

import { cn } from "@/lib/utils"

const Textarea = React.forwardRef(({ className, ...props }, ref) => {
  return (
    (<textarea
      className={cn(
        "flex min-h-[96px] w-full rounded-xl border border-input bg-secondary/80 px-3 py-2 text-sm leading-relaxed shadow-inner transition-colors placeholder:text-muted-foreground/75 hover:border-muted-foreground/60 focus-visible:border-accent focus-visible:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 resize-y",
        className
      )}
      ref={ref}
      {...props} />)
  );
})
Textarea.displayName = "Textarea"

export { Textarea }
