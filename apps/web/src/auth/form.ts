export function readText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

export function emailError(email: string): string | undefined {
  if (!email) return 'Enter your email.';
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a valid email, like name@example.com.';
  return undefined;
}

export function focusFirstError(
  form: HTMLFormElement,
  errors: Record<string, string | undefined>,
): boolean {
  const name = Object.keys(errors).find((key) => errors[key]);
  if (!name) return false;
  form.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
  return true;
}
