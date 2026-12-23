import { describe, expect, it } from "vitest";
import { ONBOARDING_PATH, SELECT_ORG_PATH, requiredEntryPath, safeRedirectPath } from "./entryRoute";

describe("requiredEntryPath", () => {
  it("envia quem ainda não tem empresa para o cadastro da primeira empresa", () => {
    expect(requiredEntryPath({ organizationCount: 0, isSuperAdmin: false, hasCurrentOrg: false })).toBe(ONBOARDING_PATH);
  });
  it("mantém o super admin sem empresas na seleção, não no cadastro", () => {
    expect(requiredEntryPath({ organizationCount: 0, isSuperAdmin: true, hasCurrentOrg: false })).toBe(SELECT_ORG_PATH);
  });
  it("pede a seleção quando há empresas mas nenhuma está aberta", () => {
    expect(requiredEntryPath({ organizationCount: 2, isSuperAdmin: false, hasCurrentOrg: false })).toBe(SELECT_ORG_PATH);
  });
  it("libera o inventário quando há uma empresa aberta", () => {
    expect(requiredEntryPath({ organizationCount: 1, isSuperAdmin: false, hasCurrentOrg: true })).toBeNull();
  });
});

describe("safeRedirectPath", () => {
  it("aceita caminhos internos, como o link de convite", () => {
    expect(safeRedirectPath("/invite/abc123")).toBe("/invite/abc123");
  });
  it("recusa endereços externos", () => {
    for (const value of ["https://exemplo.com", "//exemplo.com", "/\\exemplo.com", "", null]) expect(safeRedirectPath(value)).toBeNull();
  });
});
