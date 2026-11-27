// client/src/features/aiAssistant/hooks/useAiAssistant.js

import { useCallback, useEffect, useState } from "react";
import api from "../../../api/axios";

/**
 * Feature flag + API access for the AI writing assistant.
 * Calls GET /api/ai/status once. Any failure, or enabled !== true, keeps the assistant hidden.
 */
export function useAiAssistant() {
  const [enabled, setEnabled] = useState(false);
  const [remainingToday, setRemainingToday] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get("/ai/status")
      .then((response) => {
        if (!active) return;
        const data = response.data || {};
        if (data.enabled === true) {
          setEnabled(true);
          setRemainingToday(typeof data.remainingToday === "number" ? data.remainingToday : null);
        }
      })
      .catch(() => {
        // Stay disabled: the assistant renders nothing.
      });
    return () => {
      active = false;
    };
  }, []);

  const requestAssist = useCallback(async ({ task, text, sources }) => {
    const response = await api.post("/ai/assist", { task, text, sources });
    return response.data;
  }, []);

  return { enabled, setEnabled, remainingToday, setRemainingToday, requestAssist };
}

/**
 * Maps API errors to plain messages.
 * @returns {{ message: string, disable?: boolean, quotaExhausted?: boolean }}
 */
export function describeAiError(err) {
  if (!err || !err.response) {
    return { message: "You appear to be offline, or the server can't be reached. Check your connection and try again." };
  }

  const { status, data } = err.response;
  const code = data && Array.isArray(data.details) && data.details[0] ? data.details[0].code : null;

  switch (status) {
    case 404:
      return { message: "", disable: true };
    case 429:
      if (code === "AI_DAILY_LIMIT_REACHED") {
        return {
          message: "You have used all of today's AI suggestions. The limit resets at midnight UTC.",
          quotaExhausted: true
        };
      }
      return { message: "Too many requests. Wait a minute and try again." };
    case 422:
      return {
        message: "The suggestion was discarded because it changed facts, numbers or formatting rules. Your text is unchanged."
      };
    case 400:
      if (code === "INPUT_TOO_LONG") {
        return { message: "The selection is too long. Select a shorter passage and try again." };
      }
      return { message: "This request could not be processed. Try a different selection." };
    case 403:
      return { message: "Your account does not have access to the AI assistant." };
    case 502:
      return { message: "The AI returned an unusable response. Please try again." };
    case 503:
      return { message: "The AI service is unavailable right now. Please try again later." };
    default:
      return { message: "Something went wrong. Please try again." };
  }
}
