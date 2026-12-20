import { useId, type ReactNode } from "react";

/**
 * Hover text that also works with the keyboard (Tab to the element).
 * `size="small"` is one or two short lines for a chip or a label; `size="rich"` is for
 * a bigger element that has more to say. `align` keeps the bubble inside its card.
 */
export function Tip({
  label,
  children,
  size = "small",
  align = "center",
  side = "top",
  focusable = true,
  className = "",
}: {
  label: ReactNode;
  children: ReactNode;
  size?: "small" | "rich";
  align?: "left" | "center" | "right";
  /** which side of the element the bubble opens on: top (default) or bottom */
  side?: "top" | "bottom";
  /** false when the child is already a button or a link (it gets the focus itself) */
  focusable?: boolean;
  /** extra class on the wrapper, when the tip has to fill a grid or flex cell */
  className?: string;
}) {
  const id = useId();
  return (
    <span
      className={`tip tip-${size} tip-${align} tip-${side} ${className}`.trim()}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={id}
    >
      {children}
      <span id={id} role="tooltip" className="tip-bubble">
        {label}
      </span>
    </span>
  );
}
