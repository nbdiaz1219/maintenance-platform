import { getRoleDescription, getRoleLabel } from "../lib/permissions.js";

const selectClassName =
  "mt-1.5 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 disabled:bg-stone-50";

export default function RoleSelect({
  label,
  name = "role",
  value,
  onChange,
  roles,
  disabled = false,
  required = false,
  showDescription = true,
  id,
}) {
  const fieldId = id || name;
  const description = showDescription ? getRoleDescription(value) : "";

  const select = (
    <select
      id={fieldId}
      name={name}
      value={value}
      onChange={onChange}
      disabled={disabled}
      required={required}
      className={label ? selectClassName : selectClassName.replace("mt-1.5 ", "")}
    >
      {roles.map((role) => (
        <option key={role} value={role}>
          {getRoleLabel(role)}
        </option>
      ))}
    </select>
  );

  if (!label) {
    return (
      <div>
        {select}
        {description ? <p className="mt-1 text-xs text-stone-500">{description}</p> : null}
      </div>
    );
  }

  return (
    <label className="block text-sm font-medium text-stone-700" htmlFor={fieldId}>
      {label}
      {select}
      {description ? <p className="mt-1.5 text-xs text-stone-500">{description}</p> : null}
    </label>
  );
}
