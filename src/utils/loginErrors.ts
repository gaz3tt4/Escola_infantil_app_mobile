import { ApiError, toApiError } from '../services/errors';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailValido(email: string): boolean {
  return EMAIL.test(email.trim());
}

/** Mensagem curta e sem texto técnico para um erro de login. */
export function mensagemDeLogin(error: unknown): string {
  const apiError: ApiError = toApiError(error);

  if (apiError.kind === 'network' || apiError.kind === 'timeout') {
    return 'Sem conexão. Verifique sua internet e tente de novo.';
  }
  return apiError.message;
}
