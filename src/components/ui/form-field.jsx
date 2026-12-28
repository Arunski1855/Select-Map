import { cloneElement, isValidElement, useId } from "react";

const NATIVE = ["input", "select", "textarea"];
const shows = (v) => v != null && typeof v !== "boolean" && v !== "";

export function FormField({
  label, hint, error, required = false, optional = false,
  counter, disabled = false, htmlFor, className, children, ...rest
}) {
  const autoId = useId();
  const child = typeof children === "function" ? null : isValidElement(children) ? children : null;
  const childProps = child?.props ?? {};

  const controlId = (typeof childProps.id === "string" && childProps.id) || htmlFor || `${autoId}-control`;
  const labelId = `${autoId}-label`;
  const messageId = `${autoId}-message`;
  const counterId = `${autoId}-count`;

  const invalid = Boolean(error);
  const message = shows(error) ? error : shows(hint) ? hint : null;
  const hasCounter = shows(counter);
  const describedBy =
    [typeof childProps["aria-describedby"] === "string" ? childProps["aria-describedby"] : null, message ? messageId : null, hasCounter ? counterId : null]
      .filter(Boolean).join(" ") || undefined;

  const control = {
    id: controlId,
    "aria-describedby": describedBy,
    "aria-invalid": invalid || undefined,
    "aria-required": required || undefined,
    labelId,
    disabled: disabled || undefined,
  };

  let body = null;
  if (typeof children === "function") {
    body = children(control);
  } else if (child) {
    const tag = typeof child.type === "string" ? child.type : null;
    const native = tag !== null && NATIVE.includes(tag);
    const named = childProps["aria-label"] != null || childProps["aria-labelledby"] != null;
    body = cloneElement(child, {
      id: controlId,
      "aria-describedby": describedBy,
      "aria-invalid": invalid || childProps["aria-invalid"] || undefined,
      "aria-required": required || childProps["aria-required"] || undefined,
      ...(native && required ? { required: true } : null),
      ...(tag !== null && !native && !named && label != null ? { "aria-labelledby": labelId } : null),
      ...(disabled ? { disabled: true } : null),
    });
  }

  return (
    <div
      {...rest}
      className={["ui-fld", className].filter(Boolean).join(" ")}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
    >
      {label != null && (
        <div className="ui-fld__head">
          <label className="ui-fld__label" id={labelId} htmlFor={controlId}>
            {label}
            {required && <span className="ui-fld__required" aria-hidden="true">*</span>}
          </label>
          {optional && !required && <span className="ui-fld__optional">Optional</span>}
        </div>
      )}
      {body}
      {(message || hasCounter) && (
        <div className="ui-fld__foot">
          <p className="ui-fld__message" id={messageId} key={shows(error) ? "error" : "hint"} dir="auto" aria-live={shows(error) ? "polite" : undefined}>
            {message}
          </p>
          {hasCounter && <span className="ui-fld__count" id={counterId}>{counter}</span>}
        </div>
      )}
    </div>
  );
}
