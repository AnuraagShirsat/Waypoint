import { z } from "zod";

const positiveNumberWithDefault = (defaultValue: number) =>
  z.preprocess((val) => {
    if (val === undefined || val === null || val === "") return defaultValue;
    return Number(val);
  }, z.number().finite().positive());

const ServerConfigSchema = z.object({
  SILENT_AFTER_SECONDS: positiveNumberWithDefault(30),
  ARRIVAL_RADIUS_M: positiveNumberWithDefault(150),
  ETA_MIN_SPEED_KMH: positiveNumberWithDefault(5),
});

export type ServerConfig = z.infer<typeof ServerConfigSchema>;

/** Parse and validate status/ETA tuning parameters from environment variables. */
export function getServerConfig(
  source: Record<string, string | undefined> = process.env,
): ServerConfig {
  const parsed = ServerConfigSchema.safeParse({
    SILENT_AFTER_SECONDS: source.SILENT_AFTER_SECONDS,
    ARRIVAL_RADIUS_M: source.ARRIVAL_RADIUS_M,
    ETA_MIN_SPEED_KMH: source.ETA_MIN_SPEED_KMH,
  });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid server configuration: ${issues}`);
  }
  return parsed.data;
}
