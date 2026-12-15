import type { FormFeedback } from "../models.ts";
/** Server-side validation; never return passwords in form action data. */
export function validateClientRegistration(fields: FormData) {
  const name = fields.get("name");
  const email = fields.get("email");
  const password = fields.get("password");
  const values: NonNullable<FormFeedback["values"]> = {
    name: typeof name === "string" ? name.trim().slice(0, 100) : "",
    email: typeof email === "string" ? email.trim().slice(0, 254) : "",
  };
  const errors: NonNullable<FormFeedback["errors"]> = {};
  if (typeof name !== "string" || !name.trim() || name.length > 100) {
    errors.name = "Enter a name between 1 and 100 characters.";
  }
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    errors.email = "Enter a valid email address, such as name@example.com.";
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 1024 ||
    !password.trim()
  ) {
    errors.password = "Use a password between 8 and 1024 characters.";
  }
  if (Object.keys(errors).length) return { values, errors };
  // Select only these fields. Posted roles, IDs, and metadata never reach auth.
  return { values, errors, input: { ...values, password: password as string } };
}
