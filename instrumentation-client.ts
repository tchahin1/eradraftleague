import posthog from "posthog-js";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
const hostname = window.location.hostname;
const isLocalHost = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

if (token && apiHost && !isLocalHost) {
  try {
    posthog.init(token, {
      api_host: apiHost,
      ui_host: "https://eu.posthog.com",
      defaults: "2026-08-30",
      person_profiles: "identified_only",
      capture_pageview: "history_change",
      autocapture: false,
      capture_exceptions: false,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      disable_session_recording: true,
      disable_surveys: true,
      internal_or_test_user_hostname: null,
    });
  } catch (error) {
    console.error("PostHog failed to start", error);
  }
}
