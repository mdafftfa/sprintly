// src/components/ui/Input.jsx
import { forwardRef } from "react";

const Input = forwardRef(({ label, error, help, ...props }, ref) => (
  <div className="mb-3">
    {label && <label className="label">{label}</label>}
    <input
      ref={ref}
      className={`input ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500" : ""}`}
      {...props}
    />
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    {help && !error && <p className="mt-1 text-xs text-slate-500">{help}</p>}
  </div>
));

Input.displayName = "Input";
export default Input;
