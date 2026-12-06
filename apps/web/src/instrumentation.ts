import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

const projectToken = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
const ingestionHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
const canExportLogs = process.env.NEXT_RUNTIME !== "edge" && Boolean(projectToken && ingestionHost);

if (!canExportLogs && process.env.NODE_ENV !== "production") {
  if (!projectToken) {
    console.warn(
      "NEXT_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_KEY is configured",
    );
  }
  if (!ingestionHost) {
    console.warn(
      "NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured",
    );
  }
}

export const posthogLogProvider = canExportLogs
  ? new LoggerProvider({
      resource: resourceFromAttributes({ "service.name": "cardmaxxer-web" }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${ingestionHost}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${projectToken}`,
              "Content-Type": "application/json",
            },
          }),
          exportTimeoutMillis: 2000,
        }),
      ],
    })
  : undefined;

const applicationLogger = posthogLogProvider?.getLogger("cardmaxxer-posthog");

type LogAttributes = Record<string, string | number | boolean>;

export function emitPosthogApplicationLog(
  body: string,
  severityNumber: SeverityNumber,
  attributes: LogAttributes,
) {
  applicationLogger?.emit({ body, severityNumber, attributes });
}

export async function flushPosthogApplicationLogs() {
  await posthogLogProvider?.forceFlush();
}

export function register() {}
