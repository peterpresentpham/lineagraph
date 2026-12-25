"use client";

type Props = {
  name: string;
  label: string;
  defaultValue: string;
  options: { value: string; label: string }[];
};

/** A filter that applies as soon as it changes, without a trip to the submit button. */
export function AutoSubmitSelect({ name, label, defaultValue, options }: Props) {
  return (
    <label className="text-muted-foreground flex min-w-0 flex-1 flex-col gap-1 text-sm sm:flex-none">
      {label}
      <select
        name={name}
        defaultValue={defaultValue}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="border-input bg-card text-foreground h-11 rounded-lg border px-3 text-base"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
