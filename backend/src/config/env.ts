import { z } from "zod";

const JWT_EXPIRES_IN_PATTERN = /^\d+(ms|s|m|h|d|w|y)?$/i;

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z
    .string({ error: "DATABASE_URL is required" })
    .trim()
    .min(1, "DATABASE_URL is required"),
  JWT_SECRET: z
    .string({ error: "JWT_SECRET is required" })
    .trim()
    .min(1, "JWT_SECRET is required"),
  JWT_EXPIRES_IN: z
    .string()
    .trim()
    .regex(
      JWT_EXPIRES_IN_PATTERN,
      "JWT_EXPIRES_IN must be a numeric second value or duration string (e.g. 1h, 15m)"
    )
    .default("1h"),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): EnvConfig {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}

export function getEnv(): EnvConfig {
  return parseEnv(process.env);
}
