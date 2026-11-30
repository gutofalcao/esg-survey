export type InviteStatus = "aceito" | "revogado" | "expirado" | "pendente";

export interface InviteLike {
  email: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at?: string | null;
}

export const INVITE_VALIDITY_DAYS = 14;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function inviteStatus(inv: InviteLike, now: Date = new Date()): InviteStatus {
  if (inv.revoked_at) return "revogado";
  if (inv.accepted_at) return "aceito";
  if (new Date(inv.expires_at).getTime() < now.getTime()) return "expirado";
  return "pendente";
}

/** Dias inteiros restantes até expirar (0 quando expira hoje ou já expirou). */
export function daysUntilExpiry(expiresAt: string, now: Date = new Date()): number {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

export function newExpiryDate(now: Date = new Date()): string {
  return new Date(now.getTime() + INVITE_VALIDITY_DAYS * 86_400_000).toISOString();
}

/** Retorna a mensagem de erro em PT-BR, ou null quando o convite pode ser criado. */
export function validateInvite(
  email: string,
  existing: InviteLike[],
  memberEmails: string[] = [],
  now: Date = new Date(),
): string | null {
  const e = normalizeEmail(email);
  if (!EMAIL_RE.test(e)) return "Informe um e-mail válido.";
  if (memberEmails.map(normalizeEmail).includes(e)) return "Esta pessoa já é membro da empresa.";
  if (existing.some(i => normalizeEmail(i.email) === e && inviteStatus(i, now) === "pendente")) {
    return "Já existe um convite pendente para este e-mail.";
  }
  return null;
}
