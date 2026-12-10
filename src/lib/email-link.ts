/** Link mailto: que abre o programa de e-mail com destinatário, assunto e texto prontos. */
export function mailtoLink(to: string, subject: string, body: string) {
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join("&");
  return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}${q ? `?${q}` : ""}`;
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
