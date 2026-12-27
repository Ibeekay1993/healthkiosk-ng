
import * as React from "react"

import { cn } from "@/lib/utils"

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-[#6F8A94] bg-white px-3 py-2 text-sm text-[#0C1A21] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#5A6E77] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#0B5F73] focus-visible:outline-offset-[1px] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
