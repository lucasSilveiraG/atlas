/**
 * Internacionalização mínima. A interface hoje é só pt-BR; textos novos de uso
 * geral devem entrar neste catálogo para que outra língua possa ser adicionada
 * criando um dicionário com as mesmas chaves e registrando-o em LOCALES.
 */
import { ptBR } from './pt-BR';

export type MessageKey = keyof typeof ptBR;
export type Messages = Record<MessageKey, string>;

const LOCALES: Record<string, Messages> = { 'pt-BR': ptBR };
let current: Messages = ptBR;

export function setLocale(locale: string): void {
  current = LOCALES[locale] ?? ptBR;
  if (typeof document !== 'undefined') document.documentElement.lang = LOCALES[locale] ? locale : 'pt-BR';
}

export const availableLocales = () => Object.keys(LOCALES);

/** Traduz uma chave, substituindo {variáveis}. */
export function t(key: MessageKey, vars: Record<string, string | number> = {}): string {
  return (current[key] ?? ptBR[key] ?? key).replace(/\{(\w+)\}/g, (_, v) => String(vars[v] ?? `{${v}}`));
}
