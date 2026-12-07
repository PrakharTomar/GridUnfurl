export const REQUEST_TOOLS = ["Excel", "Google Sheets", "Gmail", "PowerPoint", "Other"] as const;
export const REQUEST_FREQUENCIES = ["Daily", "Weekly", "Monthly", "One-off"] as const;

export type RequestFormValues = {
  name: string;
  email: string;
  task: string;
  tools: string[];
  frequency: string;
  sampleLink: string;
  country: string;
  website: string;
  elapsedMs: number;
  source: string;
};

export type RequestField = keyof RequestFormValues | "form";
export type RequestErrors = Partial<Record<RequestField, string>>;

const emailPattern = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i;
const ipv4Part = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const urlPattern = new RegExp(
  "^https?:\\/\\/(?:localhost|\\[" + "[0-9a-f:]+\\]|" + ipv4Part + "(?:\\." + ipv4Part + "){3}|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,})(?::\\d{1,5})?(?:[/?#][^\\s]*)?$",
  "i",
);
const sourcePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateRequest(values: RequestFormValues): RequestErrors {
  const errors: RequestErrors = {};
  const name = values.name.trim();

  if (values.website.trim()) {
    errors.form = "We couldn't submit this request. Please email us instead.";
    return errors;
  }
  if (!Number.isFinite(values.elapsedMs) || values.elapsedMs < 3000) {
    errors.form = "Please wait a moment before submitting your request.";
  }

  if (!name) {
    errors.name = "Enter your name.";
  } else if (name.length > 100) {
    errors.name = "Name must be 100 characters or fewer.";
  }
  if (!values.email.trim()) {
    errors.email = "Enter your email address.";
  } else if (!emailPattern.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  const task = values.task.trim();
  if (task.length < 20) {
    errors.task = "Describe the task in at least 20 characters.";
  } else if (task.length > 2000) {
    errors.task = "Keep the description to 2,000 characters or fewer.";
  }

  if (values.tools.length === 0 || values.tools.some((tool) => !REQUEST_TOOLS.includes(tool as (typeof REQUEST_TOOLS)[number]))) {
    errors.tools = "Choose at least one tool involved.";
  }
  if (!REQUEST_FREQUENCIES.includes(values.frequency as (typeof REQUEST_FREQUENCIES)[number])) {
    errors.frequency = "Choose how often you do this task.";
  }

  const sampleLink = values.sampleLink.trim();
  if (sampleLink.length > 500) {
    errors.sampleLink = "Sample link must be 500 characters or fewer.";
  } else if (sampleLink && !urlPattern.test(sampleLink)) {
    errors.sampleLink = "Enter a valid link starting with http:// or https://.";
  }

  if (values.country.trim().length > 60) {
    errors.country = "Country must be 60 characters or fewer.";
  }

  if (values.source && !sourcePattern.test(values.source)) {
    errors.form = "We couldn't read the page this request came from.";
  }

  return errors;
}
