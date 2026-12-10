"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type TextFieldProps = React.ComponentProps<"input"> & {
  label?: string;
  error?: string;
  help?: string;
  wrapperClassName?: string;
};

function TextField({
  label,
  error,
  help,
  className,
  wrapperClassName,
  id,
  ...props
}: TextFieldProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const helpId = `${inputId}-help`;

  return (
    <div className={cn("mb-4", wrapperClassName)}>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={help || error ? helpId : undefined}
        className={cn(
          error && "border-red-500 focus-visible:ring-red-500/15",
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={helpId} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : help ? (
        <p id={helpId} className="mt-1.5 text-xs leading-5 text-slate-500">
          {help}
        </p>
      ) : null}
    </div>
  );
}

export { TextField };
