// src/components/ui/Input.jsx
import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const Input = forwardRef(
  ({ label, error, help, className = "", ...props }, ref) => {
    const [show, setShow] = useState(false);
    const isPassword = props.type === "password";
    const inputType = isPassword && show ? "text" : props.type;

    return (
      <div className="mb-4">
        {label && <label className="label">{label}</label>}
        <div className="relative">
          <input
            ref={ref}
            {...props}
            type={inputType}
            aria-invalid={error ? "true" : undefined}
            className={`input ${isPassword ? "pr-10" : ""} ${
              error
                ? "border-red-400 focus:border-red-500 focus:ring-red-500/25"
                : ""
            } ${className}`}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
            >
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          )}
        </div>
        {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
        {help && !error && (
          <p className="mt-1.5 text-xs text-slate-500">{help}</p>
        )}
      </div>
    );
  },
);

Input.displayName = "Input";
export default Input;
