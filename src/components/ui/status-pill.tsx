/**
 * A coloured status pill, reusing the dashboard's `.status` class.
 * `variant` picks the colour (see "Status pill variants" in ui.css):
 * "active" green, "on_leave" amber, "inactive" grey.
 */
export function StatusPill({ variant, label }: { variant: "active" | "on_leave" | "inactive"; label: string }) {
  return (
    <span className={`status ${variant}`}>
      <i /> {label}
    </span>
  );
}
