import { describe, it, expect } from "vitest";
import { inviteStatus, daysUntilExpiry, validateInvite, newExpiryDate } from "./invitations";

const now = new Date("2026-11-30T12:00:00Z");
const future = "2026-12-10T12:00:00Z";
const past = "2026-11-01T12:00:00Z";

describe("convites", () => {
  it("convite revogado nunca fica pendente", () => {
    expect(inviteStatus({ email: "a@b.com", expires_at: future, accepted_at: null, revoked_at: past }, now)).toBe("revogado");
  });
  it("convite vencido é expirado", () => {
    expect(inviteStatus({ email: "a@b.com", expires_at: past, accepted_at: null }, now)).toBe("expirado");
  });
  it("calcula dias restantes", () => {
    expect(daysUntilExpiry(future, now)).toBe(10);
    expect(daysUntilExpiry(past, now)).toBe(0);
  });
  it("renovação concede 14 dias", () => {
    expect(daysUntilExpiry(newExpiryDate(now), now)).toBe(14);
  });
  it("bloqueia e-mail inválido e convite pendente duplicado", () => {
    expect(validateInvite("inválido", [], [], now)).toMatch(/e-mail válido/);
    expect(validateInvite(" A@B.com ", [{ email: "a@b.com", expires_at: future, accepted_at: null }], [], now)).toMatch(/pendente/);
  });
  it("permite reconvidar quando o anterior expirou ou foi revogado", () => {
    expect(validateInvite("a@b.com", [{ email: "a@b.com", expires_at: past, accepted_at: null }], [], now)).toBeNull();
    expect(validateInvite("a@b.com", [{ email: "a@b.com", expires_at: future, accepted_at: null, revoked_at: past }], [], now)).toBeNull();
  });
});
