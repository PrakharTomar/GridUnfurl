"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  REQUEST_FREQUENCIES,
  REQUEST_TOOLS,
  validateRequest,
  type RequestErrors,
  type RequestFormValues,
} from "@/lib/request/validate";

type Props = { endpoint: string };
type Result = { ok: true; id: string } | { ok: false; error: string };

const initialValues: RequestFormValues = {
  name: "",
  email: "",
  task: "",
  tools: [],
  frequency: "",
  sampleLink: "",
  country: "",
  website: "",
  elapsedMs: 0,
  source: "",
};

const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  return children ? <p className="mt-1.5 text-sm text-red-700" id={id}>{children}</p> : null;
}

export function RequestForm({ endpoint }: Props) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<RequestErrors>({});
  const [sending, setSending] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAt = useRef(Date.now());
  const formRef = useRef<HTMLFormElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    const tool = new URLSearchParams(window.location.search).get("tool") ?? "";
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tool)) {
      setValues((current) => ({ ...current, source: tool }));
    }
  }, []);

  function update<K extends keyof RequestFormValues>(key: K, value: RequestFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    setSubmitError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;

    const payload: RequestFormValues = {
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      task: values.task.trim(),
      sampleLink: values.sampleLink.trim(),
      country: values.country.trim(),
      website: honeypotRef.current?.value ?? "",
      elapsedMs: Date.now() - startedAt.current,
    };
    setElapsedMs(payload.elapsedMs);
    const validationErrors = validateRequest(payload);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSending(true);
    setSubmitError("");
    try {
      const response = await fetch(endpoint, { method: "POST", body: JSON.stringify(payload) });
      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error("We couldn't read the response. Please try again.");
      }
      if (!result || typeof result !== "object") {
        throw new Error("We couldn't read the response. Please try again.");
      }
      const payloadResult = result as Result;
      if (payloadResult.ok === true && typeof payloadResult.id === "string" && response.ok) {
        setRequestId(payloadResult.id);
      } else if (payloadResult.ok === false && typeof payloadResult.error === "string") {
        throw new Error(payloadResult.error);
      } else {
        throw new Error("We couldn't send your request. Please try again.");
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "We couldn't send your request. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (requestId) {
    return (
      <div aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:p-7" role="status">
        <h2 className="text-lg font-bold text-emerald-900">Request received</h2>
        <p className="mt-2 text-sm leading-6 text-emerald-800">Your request ID is <strong>{requestId}</strong>. We&apos;ll reply by email within 2 working days.</p>
      </div>
    );
  }

  return (
    <form className="space-y-5" noValidate onSubmit={submit} ref={formRef}>
      <input name="source" type="hidden" value={values.source} />
      <input name="elapsedMs" type="hidden" value={elapsedMs} />
      <div hidden>
        <label htmlFor="website">Leave this field empty</label>
        <input autoComplete="off" id="website" name="website" ref={honeypotRef} tabIndex={-1} type="text" />
      </div>

      {submitError && (
        <div aria-live="assertive" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          <p>{submitError}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Button className="min-h-9 px-3 py-1 text-xs" disabled={sending} onClick={() => formRef.current?.requestSubmit()} type="button" variant="secondary">
              Retry
            </Button>
            <span>or email <a className="font-semibold underline" href="mailto:gridunfurl@gmail.com">gridunfurl@gmail.com</a></span>
          </div>
        </div>
      )}
      {errors.form && <p className="text-sm text-red-700" role="alert">{errors.form}</p>}

      <div>
        <label className="text-sm font-semibold text-slate-800" htmlFor="request-name">Name <span aria-hidden="true" className="text-red-700">*</span></label>
        <input aria-describedby={errors.name ? "request-name-error" : undefined} aria-invalid={Boolean(errors.name)} autoComplete="name" className={inputClass} id="request-name" maxLength={100} name="name" onChange={(event) => update("name", event.target.value)} required value={values.name} />
        <FieldError id="request-name-error">{errors.name}</FieldError>
      </div>

      <div>
        <label className="text-sm font-semibold text-slate-800" htmlFor="request-email">Email <span aria-hidden="true" className="text-red-700">*</span></label>
        <input aria-describedby={errors.email ? "request-email-error" : undefined} aria-invalid={Boolean(errors.email)} autoComplete="email" className={inputClass} id="request-email" name="email" onChange={(event) => update("email", event.target.value)} required type="email" value={values.email} />
        <FieldError id="request-email-error">{errors.email}</FieldError>
      </div>

      <div>
        <label className="text-sm font-semibold text-slate-800" htmlFor="request-task">What do you do by hand today? <span aria-hidden="true" className="text-red-700">*</span></label>
        <textarea aria-describedby={errors.task ? "request-task-error" : undefined} aria-invalid={Boolean(errors.task)} className={`${inputClass} min-h-32 resize-y`} id="request-task" maxLength={2000} minLength={20} name="task" onChange={(event) => update("task", event.target.value)} required rows={5} value={values.task} />
        <div className="mt-1.5 flex flex-wrap items-start justify-between gap-2">
          <FieldError id="request-task-error">{errors.task}</FieldError>
          <span className="ml-auto text-xs text-slate-500">{values.task.length}/2000</span>
        </div>
      </div>

      <fieldset aria-describedby={errors.tools ? "request-tools-error" : undefined} aria-invalid={Boolean(errors.tools)}>
        <legend className="text-sm font-semibold text-slate-800">Tools involved <span aria-hidden="true" className="text-red-700">*</span></legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {REQUEST_TOOLS.map((tool) => (
            <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-blue-300" key={tool}>
              <input
                checked={values.tools.includes(tool)}
                className="h-4 w-4 accent-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                name="tools"
                onChange={(event) => update("tools", event.target.checked ? [...values.tools, tool] : values.tools.filter((item) => item !== tool))}
                type="checkbox"
                value={tool}
              />
              {tool}
            </label>
          ))}
        </div>
        <FieldError id="request-tools-error">{errors.tools}</FieldError>
      </fieldset>

      <div>
        <label className="text-sm font-semibold text-slate-800" htmlFor="request-frequency">How often? <span aria-hidden="true" className="text-red-700">*</span></label>
        <select aria-describedby={errors.frequency ? "request-frequency-error" : undefined} aria-invalid={Boolean(errors.frequency)} className={inputClass} id="request-frequency" name="frequency" onChange={(event) => update("frequency", event.target.value)} required value={values.frequency}>
          <option value="">Choose one</option>
          {REQUEST_FREQUENCIES.map((frequency) => <option key={frequency} value={frequency}>{frequency}</option>)}
        </select>
        <FieldError id="request-frequency-error">{errors.frequency}</FieldError>
      </div>

      <div>
        <label className="text-sm font-semibold text-slate-800" htmlFor="request-sample-link">Link to a sample file <span className="font-normal text-slate-500">(optional)</span></label>
        <input aria-describedby={errors.sampleLink ? "request-sample-link-error" : undefined} aria-invalid={Boolean(errors.sampleLink)} className={inputClass} id="request-sample-link" maxLength={500} name="sampleLink" onChange={(event) => update("sampleLink", event.target.value)} placeholder="https://" type="url" value={values.sampleLink} />
        <p className="mt-1.5 text-xs leading-5 text-slate-500">Remove any personal or confidential data first.</p>
        <FieldError id="request-sample-link-error">{errors.sampleLink}</FieldError>
      </div>

      <div>
        <label className="text-sm font-semibold text-slate-800" htmlFor="request-country">Country <span className="font-normal text-slate-500">(optional)</span></label>
        <input aria-describedby={errors.country ? "request-country-error" : undefined} aria-invalid={Boolean(errors.country)} autoComplete="country-name" className={inputClass} id="request-country" maxLength={60} name="country" onChange={(event) => update("country", event.target.value)} value={values.country} />
        <FieldError id="request-country-error">{errors.country}</FieldError>
      </div>

      <p className="text-xs leading-5 text-slate-500">We use your answers only to reply to this request. See our <a className="font-semibold text-blue-700 underline" href="/privacy">privacy page</a>.</p>
      <Button className="min-h-11 gap-2 px-5" disabled={sending} type="submit">
        {sending && <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />}
        {sending ? "Sending request" : "Send request"}
      </Button>
    </form>
  );
}
