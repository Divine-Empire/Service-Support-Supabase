import { cloneElement, useId } from "react";
import { Label } from "../../../components/ui/label";

// Label + control + helper/error text, wired together with aria attributes.
// `children` must be a single input-like element that accepts id / aria-* props.
export default function Field({ label, required, helper, error, className = "", children }) {
  const id = useId();
  const noteId = `${id}-note`;
  const hasNote = !!(error || helper);
  const ariaProps = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": hasNote ? noteId : undefined,
    "aria-required": required || undefined,
  };
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>}
      </Label>
      {typeof children === "function" ? children(ariaProps) : cloneElement(children, ariaProps)}
      {error ? (
        <p id={noteId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : helper ? (
        <p id={noteId} className="text-xs text-muted-foreground">
          {helper}
        </p>
      ) : null}
    </div>
  );
}
