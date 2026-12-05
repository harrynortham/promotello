// The aria wiring for a field that failed validation. The message
// itself is drawn by AlertFieldError in components/ui/alert.tsx, which
// is the only thing that draws one (docs/restyle/DESIGN.md under
// Messages, and a unit test).
//
// This file used to hold a FieldError component too. It rendered
// text-destructive, a light-mode red, which read at 1.99:1 once the
// business dashboard and the setup flow went dark -- so the error was
// there, correct, and nearly invisible. Two other spellings of the
// same message had grown up beside it. There is one now.
//
//   <Input {...register("email")} {...invalidProps("email-error", errors.email)} />
//   <AlertFieldError id="email-error">{errors.email?.message}</AlertFieldError>
export function invalidProps(id: string, error?: { message?: string }) {
    return error ? { "aria-invalid": true as const, "aria-describedby": id } : {};
}
