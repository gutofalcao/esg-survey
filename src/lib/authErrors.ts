export const MIN_PASSWORD_LENGTH = 8;

const MESSAGES: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  user_already_exists: "Já existe uma conta com este e-mail. Entre ou redefina a senha.",
  email_exists: "Já existe uma conta com este e-mail. Entre ou redefina a senha.",
  weak_password: `Escolha uma senha mais forte, com pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  same_password: "A nova senha precisa ser diferente da atual.",
  over_request_rate_limit: "Muitas tentativas seguidas. Aguarde alguns minutos.",
  over_email_send_rate_limit: "Muitos e-mails enviados. Aguarde alguns minutos.",
  signup_disabled: "Novos cadastros estão desativados no momento.",
  email_address_invalid: "Informe um e-mail válido.",
  session_not_found: "Sua sessão expirou. Peça um novo link.",
  session_expired: "Sua sessão expirou. Entre novamente.",
  user_banned: "Esta conta está bloqueada. Fale com o suporte.",
};

/** Mensagem em português para um erro de autenticação. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (error?.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (/invalid login credentials/i.test(error?.message ?? "")) return MESSAGES.invalid_credentials;
  if (/failed to fetch|network/i.test(error?.message ?? "")) return "Sem conexão com o servidor. Verifique sua internet.";
  return "Não foi possível concluir. Tente novamente em instantes.";
}
