import { Landmark } from "lucide-react";
import { Input } from "../../../components/ui/input";
import Field from "../components/Field";

export function isEngineerUser(draft) {
  return (
    draft.hasEngineerContact ||
    ["sss", "eds"].some((k) => draft.access[k].enabled && draft.access[k].role === "engineer")
  );
}

export default function BankTab({ draft, errors, onTouch, onBankChange, onGoSystems }) {
  if (!isEngineerUser(draft)) {
    return (
      <div className="flex flex-col items-center rounded-lg border border-dashed px-6 py-12 text-center">
        <Landmark className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="font-medium">Bank details are for engineers</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          They are used for TA/DA transfers. Set this person's role to Engineer in Service Support or
          Engineer Dashboard to enter them.
        </p>
        <button
          type="button"
          onClick={onGoSystems}
          className="mt-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Go to Systems
        </button>
      </div>
    );
  }

  const bind = (field, extra = {}) => ({
    value: draft.bank[field],
    onChange: (e) => onBankChange(field, e.target.value),
    onBlur: () => onTouch(field),
    autoComplete: "off",
    ...extra,
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Bank details for TA/DA transfers. They appear on the senior approval email.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Bank name">
          <Input {...bind("bank_name")} />
        </Field>
        <Field label="Account holder name">
          <Input {...bind("account_holder_name")} />
        </Field>
        <Field label="Account number">
          <Input {...bind("account_number", { inputMode: "numeric" })} />
        </Field>
        <Field label="IFSC code" error={errors.ifsc_code}>
          <Input
            {...bind("ifsc_code", { maxLength: 11, placeholder: "e.g. HDFC0001234" })}
            onChange={(e) => onBankChange("ifsc_code", e.target.value.toUpperCase())}
          />
        </Field>
        <Field label="Branch" className="sm:col-span-2">
          <Input {...bind("branch")} />
        </Field>
      </div>
    </div>
  );
}
