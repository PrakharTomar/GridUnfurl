/**
 * Ready-made email templates for the HTML Mail Merge page.
 * {{Column}} is filled per person from the sheet; [square brackets] are replaced once by the sender in Gmail.
 */
export type EmailTemplate = {
  id: string;
  name: string;
  useFor: string;
  subject: string;
  /** Paragraphs separated by a blank line; single line breaks are kept. */
  body: string;
};

export const emailTemplates: readonly EmailTemplate[] = [
  {
    id: "event-invitation",
    name: "Event invitation",
    useFor: "Invite people to an event, webinar or workshop",
    subject: "You're invited, {{First name}}: [Event name] on [Date]",
    body:
      "Dear {{First name}},\n\n" +
      "We'd be delighted to have you at [Event name] on [Date] at [Venue or online link].\n\n" +
      "[One or two lines on what attendees will get: speakers, topics, networking.]\n\n" +
      "Please reply to this email to confirm your seat by [RSVP date].\n\n" +
      "Warm regards,\n[Your name]\n[Your organisation]",
  },
  {
    id: "meeting-follow-up",
    name: "Follow-up after a meeting",
    useFor: "Thank people after a call or meeting and set next steps",
    subject: "Great speaking with you, {{First name}}",
    body:
      "Dear {{First name}},\n\n" +
      "Thank you for taking the time to speak with me about {{Company}}'s plans.\n\n" +
      "As discussed, the next step is [next step]. I'll [what you will do] by [date].\n\n" +
      "Please let me know if anything else would help in the meantime.\n\n" +
      "Best regards,\n[Your name]\n[Phone number]",
  },
  {
    id: "payment-reminder",
    name: "Payment reminder",
    useFor: "Polite reminders for invoices or fees that are due",
    subject: "Reminder: invoice {{Invoice no}} due on {{Due date}}",
    body:
      "Dear {{First name}},\n\n" +
      "This is a friendly reminder that invoice {{Invoice no}} for {{Amount}} is due on {{Due date}}.\n\n" +
      "You can pay by [payment method or link]. If you have already paid, please ignore this email, and thank you.\n\n" +
      "For any questions, just reply to this email.\n\n" +
      "Regards,\n[Your name]\n[Your organisation]",
  },
  {
    id: "thank-you",
    name: "Thank you for attending",
    useFor: "Thank attendees, customers or participants",
    subject: "Thank you for joining us, {{First name}}",
    body:
      "Dear {{First name}},\n\n" +
      "Thank you for being part of [Event or programme name]. It was great to have {{Company}} with us.\n\n" +
      "[Share the slides, recording or certificate link here.]\n\n" +
      "We'd love your feedback: [feedback form link]. It takes two minutes.\n\n" +
      "With thanks,\n[Your name]",
  },
  {
    id: "introduction",
    name: "Introduction / outreach",
    useFor: "First contact with a partner, client or company",
    subject: "{{Company}} × [Your organisation]",
    body:
      "Dear {{First name}},\n\n" +
      "I'm [Your name], [your role] at [Your organisation]. We help [who you help] with [what you do].\n\n" +
      "I thought this could be useful for {{Company}} because [one specific reason].\n\n" +
      "Would you be open to a 15-minute call next week? [Suggest two time slots.]\n\n" +
      "Best regards,\n[Your name]\n[Phone number]",
  },
  {
    id: "update",
    name: "Update or announcement",
    useFor: "Share news, a schedule change or an important notice",
    subject: "An update for you, {{First name}}: [Topic]",
    body:
      "Dear {{First name}},\n\n" +
      "We wanted to let you know that [the update, in one sentence].\n\n" +
      "What this means for you: [what changes and any action needed, with dates].\n\n" +
      "If you have questions, reply to this email and we'll help.\n\n" +
      "Regards,\n[Your name]\n[Your organisation]",
  },
];

/** Column headers a template needs in the Recipients sheet, in order of first use. */
export function templateColumns(template: EmailTemplate): string[] {
  const seen = new Set<string>();
  const columns: string[] = [];
  for (const match of `${template.subject}\n${template.body}`.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
    const key = match[1].toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      columns.push(match[1]);
    }
  }
  return columns;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** HTML for pasting into a Gmail draft: one <p> per paragraph, <br> for line breaks. */
export function templateBodyHtml(template: EmailTemplate): string {
  return template.body
    .split("\n\n")
    .map((paragraph) => `<p>${paragraph.split("\n").map(escapeHtml).join("<br>")}</p>`)
    .join("");
}
