// client/src/pages/Contact.jsx

import React, { useState, useRef } from "react";
import api from "../api/axios";
import SEO from "../components/common/SEO";
import { Eyebrow } from "../components/common/EditorialPrimitives";

const ENQUIRY_REASONS = [
  { value: "General", label: "General" },
  { value: "Corrections", label: "Corrections" },
  { value: "Contribution", label: "Contribution" },
  { value: "Organisation", label: "Organisation" }
];

export default function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    reason: "General",
    articleUrl: "",
    message: "",
    website: ""
  });

  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // 'idle' | 'submitting' | 'success' | 'error'
  const [serverMessage, setServerMessage] = useState("");

  const nameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const reasonSelectRef = useRef(null);
  const articleUrlInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const errorSummaryRef = useRef(null);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Please enter your name.";
    } else if (formData.name.trim().length > 100) {
      newErrors.name = "Name must not exceed 100 characters.";
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = "Please enter your email address.";
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!formData.reason) {
      newErrors.reason = "Please select a reason for your enquiry.";
    }

    if (formData.articleUrl.trim()) {
      const trimmedUrl = formData.articleUrl.trim();
      if (trimmedUrl.length > 1000) {
        newErrors.articleUrl = "Article link must not exceed 1000 characters.";
      } else {
        try {
          const parsed = new URL(trimmedUrl);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            newErrors.articleUrl = "Please enter a valid link starting with http:// or https://.";
          }
        } catch {
          newErrors.articleUrl = "Please enter a valid URL (e.g. https://www.8bloggen.com/articles/sample).";
        }
      }
    }

    if (!formData.message.trim()) {
      newErrors.message = "Please enter your message.";
    } else if (formData.message.trim().length < 20) {
      newErrors.message = "Message must be at least 20 characters in length.";
    } else if (formData.message.trim().length > 5000) {
      newErrors.message = "Message must not exceed 5000 characters.";
    }

    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (serverMessage && status === "error") {
      setStatus("idle");
      setServerMessage("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerMessage("");

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus("idle");

      // Shift focus to the first invalid field for keyboard & assistive technology users (R11, R22)
      if (validationErrors.name && nameInputRef.current) {
        nameInputRef.current.focus();
      } else if (validationErrors.email && emailInputRef.current) {
        emailInputRef.current.focus();
      } else if (validationErrors.reason && reasonSelectRef.current) {
        reasonSelectRef.current.focus();
      } else if (validationErrors.articleUrl && articleUrlInputRef.current) {
        articleUrlInputRef.current.focus();
      } else if (validationErrors.message && messageInputRef.current) {
        messageInputRef.current.focus();
      }
      return;
    }

    try {
      setStatus("submitting");
      setErrors({});

      const response = await api.post("/contact", {
        name: formData.name.trim(),
        email: formData.email.trim(),
        reason: formData.reason,
        articleUrl: formData.articleUrl.trim(),
        message: formData.message.trim(),
        website: formData.website
      });

      if (response.data && response.data.success) {
        setStatus("success");
        setServerMessage(
          response.data.message ||
            "Thank you — your message has reached the editorial team."
        );
        setFormData({
          name: "",
          email: "",
          reason: "General",
          articleUrl: "",
          message: "",
          website: ""
        });
      } else {
        throw new Error(response.data?.error || "Submission could not be completed.");
      }
    } catch (err) {
      setStatus("error");
      const errorMsg =
        err.response?.data?.error ||
        "Could not deliver your message due to a connection or server error. Please try again.";
      setServerMessage(errorMsg);
      setTimeout(() => {
        if (errorSummaryRef.current) {
          errorSummaryRef.current.focus();
        }
      }, 50);
    }
  };

  const isCorrection = formData.reason === "Corrections";

  return (
    <div className="bg-[var(--paper)] py-12 sm:py-16 lg:py-20 text-[var(--ink)]">
      <SEO
        title="Contact — 8bloggen Reference Encyclopedia"
        description="Write to the 8bloggen editorial team for article corrections, contributions, organisation enquiries, or reference documentation questions."
        canonicalUrl="https://www.8bloggen.com/contact"
        ogType="website"
      />

      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10 sm:space-y-12">
        {/* ------------------------------------------------------------- */}
        {/* 01. PAGE INTRO (Left-aligned, capped measure per R17)         */}
        {/* ------------------------------------------------------------- */}
        <header className="space-y-3 pb-8 border-b border-[var(--line)] text-left">
          <Eyebrow className="text-[var(--muted)]">
            CONTACT
          </Eyebrow>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-normal text-[var(--ink)] tracking-tight leading-[1.15]">
            Write to the editorial team.
          </h1>

          <p className="text-base sm:text-lg text-[var(--muted)] max-w-[55ch] leading-relaxed">
            For corrections, contribution questions, organisation enquiries, or anything else about the reference.
          </p>
        </header>

        {/* ------------------------------------------------------------- */}
        {/* 02. MAIN TWO-COLUMN EDITORIAL GRID (7 cols form / 5 cols rail)*/}
        {/* ------------------------------------------------------------- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start text-left">
          {/* Left Column (7 cols): Contact Form */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="font-serif text-2xl sm:text-[1.75rem] font-normal text-[var(--ink)] tracking-tight">
                Send an enquiry
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Every message reaches the editorial team.
              </p>
            </div>

            {/* Server Error Alert with Retry Guidance (R13) */}
            {status === "error" && (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                role="alert"
                aria-live="assertive"
                className="p-4 sm:p-5 rounded-[4px] border border-rose-200 bg-rose-50 text-rose-900 space-y-1 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <div className="font-semibold text-sm">
                  Unable to send enquiry
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-rose-800">
                  {serverMessage}
                </p>
              </div>
            )}

            {/* Success Notification Banner (R10) */}
            {status === "success" ? (
              <div
                role="status"
                aria-live="polite"
                className="p-6 sm:p-8 rounded-[4px] border border-[var(--line)] bg-white text-[var(--ink)] space-y-4 shadow-none"
              >
                <div className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl text-[var(--ink)]">
                  <span className="text-[var(--accent)] text-lg" aria-hidden="true">&#x2713;</span>
                  <span>Thank you — your message has reached the editorial team.</span>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-[var(--muted)]">
                  Submissions are reviewed by our editors. If your enquiry requires a follow-up, we will reply to the email address you provided.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStatus("idle");
                      setServerMessage("");
                    }}
                    className="text-sm font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 rounded-[2px]"
                  >
                    <span>Send another enquiry</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              </div>
            ) : (
              /* The Form (R4, R9, R11, R12, R14, R19) */
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Honeypot field for bot spam deflection (hidden with CSS only; invisible to humans & assistive tech) */}
                <div
                  aria-hidden="true"
                  className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
                  style={{
                    position: "absolute",
                    left: "-9999px",
                    width: "1px",
                    height: "1px",
                    overflow: "hidden",
                    opacity: 0,
                    pointerEvents: "none"
                  }}
                >
                  <label htmlFor="contact-website" className="sr-only">
                    Leave this field empty
                  </label>
                  <input
                    type="text"
                    id="contact-website"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={formData.website}
                    onChange={handleChange}
                  />
                </div>

                {/* Name Field (R4: no required marker) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-name"
                    className="block text-sm font-medium text-[var(--ink)]"
                  >
                    Name
                  </label>
                  <input
                    ref={nameInputRef}
                    id="contact-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                    aria-required="true"
                    aria-invalid={errors.name ? "true" : "false"}
                    aria-describedby={errors.name ? "contact-name-error" : undefined}
                    disabled={status === "submitting"}
                    className={`w-full h-[46px] px-3.5 rounded-[4px] bg-white text-[15px] text-[var(--ink)] placeholder-[var(--muted)]/60 border ${
                      errors.name
                        ? "border-rose-600 focus:border-rose-600 focus:ring-rose-500/20"
                        : "border-[var(--line)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20"
                    } focus:outline-none focus:ring-2 transition-colors`}
                  />
                  {errors.name && (
                    <p id="contact-name-error" role="alert" className="text-xs text-rose-700 font-medium pt-0.5">
                      {errors.name}
                    </p>
                  )}
                </div>

                {/* Email Field (R1, R4) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-email"
                    className="block text-sm font-medium text-[var(--ink)]"
                  >
                    Email address
                  </label>
                  <input
                    ref={emailInputRef}
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={handleChange}
                    aria-required="true"
                    aria-invalid={errors.email ? "true" : "false"}
                    aria-describedby={errors.email ? "contact-email-error" : undefined}
                    disabled={status === "submitting"}
                    className={`w-full h-[46px] px-3.5 rounded-[4px] bg-white text-[15px] text-[var(--ink)] placeholder-[var(--muted)]/60 border ${
                      errors.email
                        ? "border-rose-600 focus:border-rose-600 focus:ring-rose-500/20"
                        : "border-[var(--line)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20"
                    } focus:outline-none focus:ring-2 transition-colors`}
                  />
                  {errors.email && (
                    <p id="contact-email-error" role="alert" className="text-xs text-rose-700 font-medium pt-0.5">
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Reason Select (R1, R9, R19: exactly 4 categories, British spelling) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-reason"
                    className="block text-sm font-medium text-[var(--ink)]"
                  >
                    Reason
                  </label>
                  <div className="relative">
                    <select
                      ref={reasonSelectRef}
                      id="contact-reason"
                      name="reason"
                      value={formData.reason}
                      onChange={handleChange}
                      aria-required="true"
                      disabled={status === "submitting"}
                      className="w-full h-[46px] pl-3.5 pr-10 rounded-[4px] bg-white text-[15px] text-[var(--ink)] border border-[var(--line)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 transition-colors appearance-none cursor-pointer"
                    >
                      {ENQUIRY_REASONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    {/* Consistent cross-browser select chevron */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-[var(--muted)]"
                    >
                      <svg
                        className="w-4 h-4 text-current"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Article Link Field (R2, R4, R9: marked (optional), plain placeholder, emphasized on Corrections) */}
                <div
                  className={`space-y-1.5 transition-all rounded-[4px] ${
                    isCorrection
                      ? "p-4 bg-white border border-[var(--line)] border-l-4 border-l-[var(--accent)]"
                      : ""
                  }`}
                >
                  <div className="flex items-baseline justify-between">
                    <label
                      htmlFor="contact-article-url"
                      className="block text-sm font-medium text-[var(--ink)]"
                    >
                      Article link{" "}
                      <span className="text-[var(--muted)] text-[13px] font-normal">
                        (optional)
                      </span>
                    </label>
                    {isCorrection && (
                      <span className="text-xs text-[var(--accent)] font-medium">
                        Recommended for corrections
                      </span>
                    )}
                  </div>
                  <input
                    ref={articleUrlInputRef}
                    id="contact-article-url"
                    name="articleUrl"
                    type="url"
                    placeholder="Paste the link of the article you're reporting."
                    value={formData.articleUrl}
                    onChange={handleChange}
                    aria-invalid={errors.articleUrl ? "true" : "false"}
                    aria-describedby={errors.articleUrl ? "contact-article-url-error" : undefined}
                    disabled={status === "submitting"}
                    className={`w-full h-[46px] px-3.5 rounded-[4px] bg-white text-[15px] text-[var(--ink)] placeholder-[var(--muted)]/60 border ${
                      errors.articleUrl
                        ? "border-rose-600 focus:border-rose-600 focus:ring-rose-500/20"
                        : "border-[var(--line)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20"
                    } focus:outline-none focus:ring-2 transition-colors`}
                  />
                  {errors.articleUrl && (
                    <p id="contact-article-url-error" role="alert" className="text-xs text-rose-700 font-medium pt-0.5">
                      {errors.articleUrl}
                    </p>
                  )}
                </div>

                {/* Message Field (R4, R11, R12) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-message"
                    className="block text-sm font-medium text-[var(--ink)]"
                  >
                    Message
                  </label>
                  <textarea
                    ref={messageInputRef}
                    id="contact-message"
                    name="message"
                    rows={6}
                    value={formData.message}
                    onChange={handleChange}
                    aria-required="true"
                    aria-invalid={errors.message ? "true" : "false"}
                    aria-describedby={errors.message ? "contact-message-error" : "contact-message-counter"}
                    disabled={status === "submitting"}
                    className={`w-full p-3.5 rounded-[4px] bg-white text-[15px] text-[var(--ink)] leading-relaxed border ${
                      errors.message
                        ? "border-rose-600 focus:border-rose-600 focus:ring-rose-500/20"
                        : "border-[var(--line)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20"
                    } focus:outline-none focus:ring-2 transition-colors`}
                  />
                  {/* Character counter aligned at lower edge (R12) */}
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      {errors.message && (
                        <p id="contact-message-error" role="alert" className="text-xs text-rose-700 font-medium">
                          {errors.message}
                        </p>
                      )}
                    </div>
                    <span
                      id="contact-message-counter"
                      aria-live="polite"
                      className="font-mono text-xs text-[var(--muted)] tabular-nums shrink-0 ml-auto"
                    >
                      {formData.message.length} / 5000
                    </span>
                  </div>
                </div>

                {/* Submit Action (R8, R13, R14: deep navy ink button, privacy line) */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={status === "submitting"}
                    className="w-full sm:w-auto min-w-[160px] h-[46px] px-6 rounded-[4px] bg-[var(--ink)] hover:bg-[#1a2c47] text-[var(--paper)] font-medium text-sm transition-colors cursor-pointer select-none disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 flex items-center justify-center gap-2 shadow-none"
                  >
                    {status === "submitting" ? (
                      <>
                        <svg
                          className="animate-spin h-4 w-4 text-current"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v8H4z"
                          />
                        </svg>
                        <span>Sending message&hellip;</span>
                      </>
                    ) : (
                      <>
                        <span>Send enquiry</span>
                        <span aria-hidden="true">&rarr;</span>
                      </>
                    )}
                  </button>

                  {/* Privacy line under submit button (R8) */}
                  <p className="mt-3 text-xs text-[var(--muted)] leading-relaxed">
                    We use your details only to reply to this message.
                  </p>
                </div>
              </form>
            )}
          </div>

          {/* Right Column (5 cols): Editorial Guidance Desk (R15, R16, R18, R20) */}
          <aside
            aria-labelledby="editorial-desk-guidance"
            className="lg:col-span-5 space-y-6 lg:pl-10 lg:border-l lg:border-[var(--line)] pt-4 lg:pt-0"
          >
            <div>
              <h2
                id="editorial-desk-guidance"
                className="font-serif text-xl sm:text-[1.35rem] font-normal text-[var(--ink)] tracking-tight"
              >
                Editorial guidance
              </h2>
            </div>

            <div className="space-y-6">
              {/* Guidance Block 1: Corrections */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] font-mono">
                  CORRECTIONS
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink)]/85">
                  Found an error or missing citation in a published reference? Select <em>Corrections</em>, paste the article link, describe the discrepancy, and cite a verifiable source where possible.
                </p>
              </div>

              <div className="border-b border-[var(--line)]" aria-hidden="true" />

              {/* Guidance Block 2: Contributions */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] font-mono">
                  CONTRIBUTIONS
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink)]/85">
                  Need guidance drafting or sourcing a reference? Tell us what historical topic, place, or cultural subject you wish to document and what primary sources you have available.
                </p>
              </div>

              <div className="border-b border-[var(--line)]" aria-hidden="true" />

              {/* Guidance Block 3: Organisations (R1, R6: British spelling, verified truth) */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] font-mono">
                  ORGANISATIONS
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink)]/85">
                  Cultural institutions, libraries, universities, and research bodies can write to discuss institutional documentation, archive collaborations, or regional heritage projects.
                </p>
              </div>

              <div className="border-b border-[var(--line)]" aria-hidden="true" />

              {/* Guidance Block 4: General (R1, R5: Non-circular, useful guidance) */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] font-mono">
                  GENERAL
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink)]/85">
                  For technical issues with the website, general questions about the reference, factual corrections spanning multiple subjects, or partnership enquiries.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
