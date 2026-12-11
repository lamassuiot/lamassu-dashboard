const CERTIFICATE_BLOCK = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g;

/**
 * Splits text holding one or more PEM certificates (a pasted bundle or several files joined
 * together) into its certificate blocks, dropping repeated ones. Text without any certificate block
 * comes back as a single entry so the caller can report it as invalid; blank text gives none.
 */
export function splitPemCertificates(text: string): string[] {
  const blocks = text.match(CERTIFICATE_BLOCK);
  if (!blocks) return text.trim() ? [text.trim()] : [];
  return [...new Set(blocks.map(block => block.trim()))];
}
