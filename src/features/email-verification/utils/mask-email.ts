/**
 * a•••@gmail.com, as the backend masks an address
 * (mulearn-rs crates/email_verification/src/address.rs `mask`).
 */
export function maskEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const at = normalized.indexOf("@");
  const local = at > 0 ? normalized.slice(0, at) : "";
  if (!local) return "•••";
  const [first] = Array.from(local);
  return `${first}•••@${normalized.slice(at + 1)}`;
}
