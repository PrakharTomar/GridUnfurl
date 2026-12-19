/**
 * Google Sheets templates for tools that live inside Google Sheets/Gmail.
 * Each value comes from a Cloudflare build variable holding the template's Sheet URL or ID.
 * (NEXT_PUBLIC_ variables must be read by their full name so Next.js can inline them.)
 */
const templates: Record<string, string | undefined> = {
  "html-mail-merge": process.env.NEXT_PUBLIC_TEMPLATE_HTML_MAIL_MERGE,
  "gmail-to-sheet": process.env.NEXT_PUBLIC_TEMPLATE_GMAIL_TO_SHEET,
  "sheet-to-slides": process.env.NEXT_PUBLIC_TEMPLATE_SHEET_TO_SLIDES,
};

export function sheetIdFrom(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const fromUrl = /\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/.exec(trimmed);
  if (fromUrl) return fromUrl[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(trimmed) ? trimmed : null;
}

export function templateCopyUrl(slug: string): string | null {
  const id = sheetIdFrom(templates[slug]);
  return id ? `https://docs.google.com/spreadsheets/d/${id}/copy` : null;
}
