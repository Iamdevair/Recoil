import type { HttpMethod, PreflightResult } from "@recoil/shared";

export interface PreflightOptions {
  originUrl: string;
  method: HttpMethod;
  /** Optional header name & secret for Probe 2 (authenticated API authenticity verification) */
  authHeader?: string;
  authSecret?: string;
  /** True when the private API key is embedded directly inside originUrl (e.g. Alchemy /v2/<key>) */
  keyInUrl?: boolean;
  /** Optional sample query string (GET) or JSON body (POST) to verify real API response */
  sampleInput?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function buildTargetUrl(originUrl: string, method: HttpMethod, sampleInput?: string): string {
  if (method !== "GET" || !sampleInput?.trim()) return originUrl;
  const qs = sampleInput.trim().replace(/^\?/, "");
  return `${originUrl}${originUrl.includes("?") ? "&" : "?"}${qs}`;
}

function isHtmlPayload(contentType: string, rawText: string): boolean {
  const ct = contentType.toLowerCase();
  const trimmed = rawText.trim().toLowerCase();
  return ct.includes("text/html") || trimmed.startsWith("<!doctype") || trimmed.startsWith("<html");
}

function inspectApiPayload(contentType: string, rawText: string) {
  let isJsonApi = contentType.toLowerCase().includes("application/json");
  let detectedFields: string[] = [];
  try {
    const parsed = JSON.parse(rawText) as unknown;
    isJsonApi = true;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      detectedFields = Object.keys(parsed as Record<string, unknown>).slice(0, 8);
    }
  } catch {
    // non-JSON plain text/CSV API
  }
  return { isJsonApi, detectedFields };
}

/**
 * 2-Step Automated Origin Verification:
 * - Standard / Header-Locked API:
 *   Probe 1 (No auth header): MUST reject with 401/403 (2xx is BLOCKED).
 *   Probe 2 (With auth header + optional sampleInput): MUST return 2xx real API data (blocks HTML).
 * - Key-in-URL Private API (e.g. Alchemy RPC):
 *   Probes with sampleInput and confirms 2xx real JSON/API data (blocks HTML & errors).
 */
export async function runOriginLockPreflight(
  opts: PreflightOptions
): Promise<PreflightResult> {
  const {
    originUrl,
    method,
    authHeader = "x-recoil-secret",
    authSecret,
    keyInUrl = false,
    sampleInput,
    timeoutMs = 5000,
    fetchImpl = fetch,
  } = opts;

  const checkedAt = new Date().toISOString();

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(originUrl);
  } catch {
    return {
      status: "warning",
      httpStatus: null,
      checkedUrl: originUrl,
      method,
      reason: "Invalid URL format. Paste a full http:// or https:// API link.",
      checkedAt,
    };
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return {
      status: "warning",
      httpStatus: null,
      checkedUrl: originUrl,
      method,
      reason: "Link must start with http:// or https://.",
      checkedAt,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const hasBody = method === "POST" || method === "PUT" || method === "PATCH";
    const targetUrl = buildTargetUrl(originUrl, method, sampleInput);
    const bodyPayload = hasBody ? sampleInput?.trim() || "{}" : undefined;

    // Mode 1: Private Key embedded in URL (e.g., Alchemy RPC)
    if (keyInUrl) {
      const res = await fetchImpl(targetUrl, {
        method,
        headers: {
          "user-agent": "Recoil-Verifier/1.0",
          ...(hasBody ? { "content-type": "application/json" } : {}),
        },
        ...(hasBody ? { body: bodyPayload } : {}),
        redirect: "manual",
        signal: controller.signal,
      });

      const ct = res.headers.get("content-type") ?? "";
      const rawText = await res.text();

      if (isHtmlPayload(ct, rawText)) {
        return {
          status: "blocked",
          httpStatus: res.status,
          checkedUrl: originUrl,
          method,
          reason: "This link returned a webpage (HTML) instead of an API response.",
          checkedAt,
          verifiedApi: false,
          isJsonApi: false,
        };
      }

      if (res.status >= 200 && res.status < 300) {
        const { isJsonApi, detectedFields } = inspectApiPayload(ct, rawText);
        return {
          status: "passed",
          httpStatus: res.status,
          checkedUrl: originUrl,
          method,
          reason: `Verified private API (${detectedFields.length} fields detected). Your URL key will stay hidden behind Recoil.`,
          checkedAt,
          verifiedApi: true,
          isJsonApi,
          detectedFields,
        };
      }

      return {
        status: "warning",
        httpStatus: res.status,
        checkedUrl: originUrl,
        method,
        reason: `API returned HTTP ${res.status}. Add a valid Sample Input (e.g. JSON body for POST) and try again.`,
        checkedAt,
        verifiedApi: false,
      };
    }

    // Mode 2: Standard Header-Locked API — Probe 1 (Unauthenticated)
    const res = await fetchImpl(targetUrl, {
      method,
      headers: {
        "user-agent": "Recoil-Verifier/1.0",
        ...(hasBody ? { "content-type": "application/json" } : {}),
      },
      ...(hasBody ? { body: bodyPayload } : {}),
      redirect: "manual",
      signal: controller.signal,
    });

    if (res.status >= 200 && res.status < 300) {
      return {
        status: "blocked",
        httpStatus: res.status,
        checkedUrl: originUrl,
        method,
        reason: `This link responded HTTP ${res.status} without authentication. Protect it first (or select 'Key in URL' if your private key is inside the URL).`,
        checkedAt,
        verifiedApi: false,
      };
    }

    if (res.status !== 401 && res.status !== 403) {
      return {
        status: "warning",
        httpStatus: res.status,
        checkedUrl: originUrl,
        method,
        reason: `Link returned HTTP ${res.status} during verification. Check the URL, method, and Sample Input.`,
        checkedAt,
        verifiedApi: false,
      };
    }

    // Probe 1 passed (401/403). Run Probe 2 if authSecret is provided.
    if (authSecret) {
      const authRes = await fetchImpl(targetUrl, {
        method,
        headers: {
          "user-agent": "Recoil-Verifier/1.0",
          [authHeader]: authSecret,
          ...(hasBody ? { "content-type": "application/json" } : {}),
        },
        ...(hasBody ? { body: bodyPayload } : {}),
        redirect: "manual",
        signal: controller.signal,
      });

      const contentType = authRes.headers.get("content-type") ?? "";
      const rawText = await authRes.text();

      if (isHtmlPayload(contentType, rawText)) {
        return {
          status: "blocked",
          httpStatus: authRes.status,
          checkedUrl: originUrl,
          method,
          reason:
            "This link returned a webpage (HTML) instead of an API response. Paste a real JSON/data API endpoint.",
          checkedAt,
          verifiedApi: false,
          isJsonApi: false,
        };
      }

      if (authRes.status >= 200 && authRes.status < 300) {
        const { isJsonApi, detectedFields } = inspectApiPayload(contentType, rawText);
        return {
          status: "passed",
          httpStatus: res.status,
          checkedUrl: originUrl,
          method,
          reason: isJsonApi
            ? `Verified locked JSON API (${detectedFields.length} fields detected).`
            : "Verified locked API endpoint.",
          checkedAt,
          verifiedApi: true,
          isJsonApi,
          detectedFields,
        };
      }

      return {
        status: "warning",
        httpStatus: authRes.status,
        checkedUrl: originUrl,
        method,
        reason: `Link is locked (${res.status}), but rejected or errored on the authenticated check (HTTP ${authRes.status}). Check your key and Sample Input.`,
        checkedAt,
        verifiedApi: false,
      };
    }

    return {
      status: "passed",
      httpStatus: res.status,
      checkedUrl: originUrl,
      method,
      reason: `Link rejected unauthenticated ${method} probe with HTTP ${res.status}. Protection verified.`,
      checkedAt,
      verifiedApi: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Network error";
    return {
      status: "warning",
      httpStatus: null,
      checkedUrl: originUrl,
      method,
      reason: `Could not reach link: ${message}`,
      checkedAt,
    };
  } finally {
    clearTimeout(timer);
  }
}
