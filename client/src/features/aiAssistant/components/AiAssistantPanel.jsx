// client/src/features/aiAssistant/components/AiAssistantPanel.jsx

import React, { useEffect, useId, useRef, useState } from "react";
import { useAiAssistant, describeAiError } from "../hooks/useAiAssistant";
import { wordDiff, htmlToPlainText, plainTextToEditorContent } from "../utils/wordDiff";

const ACTIONS = [
  { task: "polish", label: "Polish", hint: "Fix grammar, spelling and clarity" },
  { task: "format", label: "Format", hint: "Add headings, lists and paragraphs" },
  { task: "outline", label: "Outline", hint: "Insert an outline after the selection" },
  { task: "meta", label: "Title & summary", hint: "Suggest a title, summary and meta description" },
  { task: "source_check", label: "Source check", hint: "Flag claims without a listed source" }
];

const META_FIELDS = [
  { key: "title", label: "Title" },
  { key: "summary", label: "Summary" },
  { key: "metaDescription", label: "Meta description" }
];

const MAX_SOURCES = 30;

// Flattens SourceList entries to short strings (ids and empty fields dropped).
function sourcesForRequest(sources) {
  if (!Array.isArray(sources)) return [];
  return sources
    .slice(0, MAX_SOURCES)
    .map((source) => {
      if (typeof source === "string") return source.trim().slice(0, 500);
      if (!source || typeof source !== "object") return "";
      return Object.entries(source)
        .filter(([key, value]) => typeof value === "string" && value.trim() && !/^_?id$/i.test(key))
        .map(([, value]) => value.trim())
        .join(" | ")
        .slice(0, 500);
    })
    .filter(Boolean);
}

const buttonClass =
  "px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#D8E0EA] bg-white text-slate-700 " +
  "hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] " +
  "disabled:opacity-50 disabled:cursor-not-allowed";

const primaryButtonClass =
  "px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--ink)] text-white hover:opacity-90 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

function DiffView({ segments }) {
  return (
    <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
      {segments.map((segment, index) => {
        if (segment.type === "added") {
          return (
            <ins key={index} className="no-underline bg-emerald-100 text-emerald-900 rounded px-0.5">
              <span className="sr-only">Added: </span>
              {segment.value}{" "}
            </ins>
          );
        }
        if (segment.type === "removed") {
          return (
            <del key={index} className="bg-rose-100 text-rose-800 rounded px-0.5">
              <span className="sr-only">Removed: </span>
              {segment.value}
            </del>
          );
        }
        return <span key={index}>{segment.value} </span>;
      })}
    </p>
  );
}

export default function AiAssistantPanel({ editorRef, sources = [], disabled = false }) {
  const { enabled, setEnabled, remainingToday, setRemainingToday, requestAssist } = useAiAssistant();
  const [loadingTask, setLoadingTask] = useState(null);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null); // { task, range, data }
  const [copiedKey, setCopiedKey] = useState(null);
  const resultRef = useRef(null);
  const headingId = useId();

  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.focus();
    }
  }, [result]);

  if (!enabled) {
    return null;
  }

  const quotaExhausted = remainingToday === 0;
  const busy = loadingTask !== null;

  const runTask = async (task) => {
    setCopiedKey(null);

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setMessage("You appear to be offline. Check your connection and try again.");
      return;
    }

    const range = editorRef?.current?.getSelection ? editorRef.current.getSelection() : null;
    if (!range || !range.text.trim()) {
      setMessage("Select some text in the editor first.");
      return;
    }

    setResult(null);
    setMessage("");
    setLoadingTask(task);

    try {
      const response = await requestAssist({
        task,
        text: range.text,
        sources: task === "source_check" ? sourcesForRequest(sources) : undefined
      });
      if (typeof response.remainingToday === "number") {
        setRemainingToday(response.remainingToday);
      }
      setResult({ task, range, data: response.result });
    } catch (err) {
      const described = describeAiError(err);
      if (described.disable) {
        setEnabled(false);
        return;
      }
      if (described.quotaExhausted) {
        setRemainingToday(0);
      }
      setMessage(described.message);
    } finally {
      setLoadingTask(null);
    }
  };

  const acceptResult = () => {
    if (!result || !editorRef?.current?.replaceRange) return;

    let content;
    let options = {};
    if (result.task === "polish") {
      content = plainTextToEditorContent(result.data);
    } else if (result.task === "format") {
      content = result.data;
    } else if (result.task === "outline") {
      content = result.data;
      options = { insertAfter: true };
    } else {
      return;
    }

    const outcome = editorRef.current.replaceRange(result.range, content, options);
    if (!outcome || !outcome.ok) {
      setMessage(
        outcome && outcome.reason === "locked"
          ? "The editor is locked, so the suggestion can't be applied."
          : "The text changed. Run it again."
      );
      setResult(null);
      return;
    }
    setResult(null);
    setMessage("Suggestion applied.");
  };

  const rejectResult = () => {
    setResult(null);
    setMessage("Suggestion discarded. Your text is unchanged.");
  };

  const copyText = async (key, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
    } catch {
      setMessage("Copy failed. Select the text and copy it manually.");
    }
  };

  const renderResult = () => {
    if (!result) return null;
    const { task, range, data } = result;

    if (task === "polish" || task === "format" || task === "outline") {
      const before = task === "outline" ? "" : range.text;
      const after = task === "polish" ? data : htmlToPlainText(data);
      const note =
        task === "format"
          ? "Headings, lists and paragraphs are applied when you accept."
          : task === "outline"
            ? "The outline is inserted after your selection when you accept."
            : "Changes replace your selection when you accept.";

      return (
        <>
          <p className="text-xs text-slate-500">{note}</p>
          <DiffView segments={wordDiff(before, after)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButtonClass} onClick={acceptResult} disabled={disabled}>
              Accept
            </button>
            <button type="button" className={buttonClass} onClick={rejectResult}>
              Reject
            </button>
          </div>
        </>
      );
    }

    if (task === "meta") {
      return (
        <>
          <dl className="space-y-3">
            {META_FIELDS.map(({ key, label }) => (
              <div key={key}>
                <dt className="text-xs font-semibold text-slate-600">{label}</dt>
                <dd className="mt-1 flex items-start justify-between gap-3">
                  <span className="text-sm text-slate-800">{data[key] || "—"}</span>
                  {data[key] ? (
                    <button
                      type="button"
                      className={`${buttonClass} shrink-0`}
                      onClick={() => copyText(key, data[key])}
                      aria-label={`Copy ${label.toLowerCase()}`}
                    >
                      {copiedKey === key ? "Copied" : "Copy"}
                    </button>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
          <button type="button" className={buttonClass} onClick={() => setResult(null)}>
            Close
          </button>
        </>
      );
    }

    // source_check
    const flags = Array.isArray(data.flags) ? data.flags : [];
    return (
      <>
        {flags.length === 0 ? (
          <p className="text-sm text-slate-700">No unsourced claims were flagged in the selection.</p>
        ) : (
          <>
            <p className="text-xs text-slate-500">
              These sentences may need a source. Flags are hints only; check them against your sources.
            </p>
            <ul className="list-disc pl-5 space-y-2">
              {flags.map((flag, index) => (
                <li key={index} className="text-sm text-slate-800">
                  <span className="font-medium">{flag.sentence}</span>
                  {flag.reason ? <span className="block text-xs text-slate-500">{flag.reason}</span> : null}
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" className={buttonClass} onClick={() => setResult(null)}>
          Close
        </button>
      </>
    );
  };

  return (
    <section
      aria-labelledby={headingId}
      className="mt-3 rounded-xl border border-[#D8E0EA] bg-[var(--paper)] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={headingId} className="text-sm font-bold text-[var(--ink)]">
          AI writing assistant
        </h3>
        {typeof remainingToday === "number" ? (
          <span className="text-[11px] text-[var(--muted)]">
            {remainingToday} {remainingToday === 1 ? "suggestion" : "suggestions"} left today
          </span>
        ) : null}
      </div>

      <p className="text-xs text-[var(--muted)]">
        Selected text is sent to an AI provider to generate suggestions.
      </p>

      <div role="group" aria-label="AI actions for the selected text" className="flex flex-wrap gap-2">
        {ACTIONS.map((action) => (
          <button
            key={action.task}
            type="button"
            className={buttonClass}
            onClick={() => runTask(action.task)}
            disabled={disabled || busy || quotaExhausted}
            title={action.hint}
            aria-describedby={`${headingId}-${action.task}`}
          >
            {loadingTask === action.task ? "Working…" : action.label}
            <span id={`${headingId}-${action.task}`} className="sr-only">
              {action.hint}
            </span>
          </button>
        ))}
      </div>

      {disabled ? (
        <p className="text-xs text-[var(--muted)]">The assistant is unavailable while this article is locked for review.</p>
      ) : null}

      <div role="status" aria-live="polite" className="text-xs text-slate-700 min-h-[1rem]">
        {busy ? "Generating a suggestion…" : message}
      </div>

      {result ? (
        <div
          ref={resultRef}
          tabIndex={-1}
          aria-live="polite"
          aria-label="AI suggestion"
          className="rounded-lg border border-[#D8E0EA] bg-white p-3 space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {renderResult()}
        </div>
      ) : null}
    </section>
  );
}
