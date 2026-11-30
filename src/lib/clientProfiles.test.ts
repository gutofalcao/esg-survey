import { describe, expect, it } from "vitest";
import { canManageClient, clientProfileSchema } from "./clientProfiles";

describe("perfis de clientes", () => {
  const profile = { name: "Cliente", cnpj: "", sector: "", responsible_person: "", responsible_email: "", consolidation_approach: "controle_operacional", base_year: 2027, inventory_years: [2027, 2028] };
  it("preserva anos futuros escolhidos em vez de fixar 2024–2026", () => {
    const result = clientProfileSchema.parse(profile);
    expect(result.inventory_years).toEqual([2027, 2028]);
    expect(result.base_year).toBe(2027);
  });
  it("mantém o ano base dentro dos anos de inventário", () => {
    expect(clientProfileSchema.safeParse({ ...profile, base_year: 2026 }).success).toBe(false);
    expect(clientProfileSchema.safeParse(profile).success).toBe(true);
  });
  it("não cria perfis sem nome ou sem anos", () => {
    expect(clientProfileSchema.safeParse({ ...profile, name: " " }).success).toBe(false);
    expect(clientProfileSchema.safeParse({ ...profile, inventory_years: [] }).success).toBe(false);
  });
  it("mostra gestão apenas a proprietários, administradores ou super administradores", () => {
    expect(canManageClient({ role: "owner" }, false)).toBe(true);
    expect(canManageClient({ role: "admin" }, false)).toBe(true);
    expect(canManageClient({ role: "editor" }, false)).toBe(false);
    expect(canManageClient({ role: "viewer" }, false)).toBe(false);
    expect(canManageClient({ role: "viewer" }, true)).toBe(true);
  });
});