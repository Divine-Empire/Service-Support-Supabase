import { useState } from "react";
import { Eye, EyeOff, Wand2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import Field from "../components/Field";

const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generatePassword(length = 10) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join("");
}

export default function ProfileTab({ draft, isCreate, errors, onTouch, onChange, onProfileChange }) {
  const [showPassword, setShowPassword] = useState(false);
  const nameLocked = draft.hasEngineerContact && !isCreate;

  const text = (field, extra = {}) => ({
    value: draft[field],
    onChange: (e) => onChange(field, e.target.value),
    onBlur: () => onTouch(field),
    ...extra,
  });
  const profileProps = (field, extra = {}) => ({
    value: draft.profile[field],
    onChange: (e) => onProfileChange(field, e.target.value),
    onBlur: () => onTouch(field),
    ...extra,
  });

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Full name"
          required
          error={errors.full_name}
          helper={nameLocked ? "Engineer name is used on tickets and cannot be renamed" : undefined}
          className="sm:col-span-2"
        >
          <Input {...text("full_name", { readOnly: nameLocked, autoComplete: "off", placeholder: "e.g. Rahul Sharma" })} />
        </Field>

        <Field label="Username" required error={errors.username} helper="The name used to sign in">
          <Input {...text("username", { autoComplete: "off", autoCapitalize: "none", placeholder: "e.g. rahul.s" })} />
        </Field>

        <Field
          label="Password"
          required={isCreate}
          error={errors.password}
          helper={isCreate ? undefined : "Leave as is to keep the current password"}
        >
          {(aria) => (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                {...aria}
                {...text("password", {
                  type: showPassword ? "text" : "password",
                  autoComplete: "new-password",
                  className: "pr-10",
                })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => {
                onChange("password", generatePassword());
                onTouch("password");
                setShowPassword(true);
              }}
            >
              <Wand2 aria-hidden="true" /> Generate
            </Button>
          </div>
          )}
        </Field>

        <Field label="Position">
          <Input {...profileProps("position", { placeholder: "e.g. Service Engineer" })} />
        </Field>
        <Field label="Department">
          <Input {...profileProps("department", { placeholder: "e.g. Service" })} />
        </Field>

        <Field label="WhatsApp number" error={errors.whatsapp_number} helper="Used for WhatsApp alerts">
          <Input
            {...profileProps("whatsapp_number", {
              inputMode: "numeric",
              maxLength: 10,
              autoComplete: "off",
              placeholder: "10-digit mobile number",
            })}
            onChange={(e) => onProfileChange("whatsapp_number", e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input {...profileProps("email", { type: "email", autoComplete: "off", placeholder: "name@company.com" })} />
        </Field>
      </section>
    </div>
  );
}
