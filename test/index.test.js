"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const {
  EnvValidationError,
  validateEnv,
  redactConfig
} = require("../src");

test("converts a numeric environment value", () => {
  const result = validateEnv(
    { PORT: { type: "number", required: true } },
    { PORT: "5000" }
  );

  assert.equal(result.PORT, 5000);
});

test("uses a default when a value is missing or whitespace-only", () => {
  const result = validateEnv(
    { PORT: { type: "number", default: 3000 } },
    { PORT: "   " }
  );

  assert.equal(result.PORT, 3000);
});

test("converts true, false, 1, and 0 strings to booleans", () => {
  const result = validateEnv(
    {
      A: { type: "boolean" },
      B: { type: "boolean" },
      C: { type: "boolean" },
      D: { type: "boolean" }
    },
    { A: "TRUE", B: "false", C: "1", D: "0" }
  );

  assert.deepEqual(result, { A: true, B: false, C: true, D: false });
});

test("validates url type", () => {
  const result = validateEnv(
    { DATABASE_URL: { type: "url", required: true } },
    { DATABASE_URL: "postgresql://localhost:5432/example" }
  );

  assert.equal(result.DATABASE_URL, "postgresql://localhost:5432/example");

  assert.throws(
    () =>
      validateEnv(
        { DATABASE_URL: { type: "url", required: true } },
        { DATABASE_URL: "not-a-url" }
      ),
    /DATABASE_URL must be a valid URL/
  );
});

test("validates string minLength, maxLength, and pattern", () => {
  const result = validateEnv(
    {
      JWT_SECRET: { type: "string", minLength: 8, maxLength: 32 },
      APP_PREFIX: { type: "string", pattern: /^[a-z]+_[0-9]+$/g }
    },
    {
      JWT_SECRET: "super-secret-value",
      APP_PREFIX: "app_42"
    }
  );

  assert.equal(result.JWT_SECRET, "super-secret-value");
  assert.equal(result.APP_PREFIX, "app_42");

  assert.throws(
    () =>
      validateEnv(
        { JWT_SECRET: { type: "string", minLength: 10 } },
        { JWT_SECRET: "short" }
      ),
    /JWT_SECRET must be at least 10 characters/
  );

  assert.throws(
    () =>
      validateEnv(
        { APP_PREFIX: { type: "string", pattern: /^[a-z]+$/ } },
        { APP_PREFIX: "INVALID-123" }
      ),
    /APP_PREFIX does not match the required format/
  );
});

test("reports a missing required variable with EnvValidationError", () => {
  assert.throws(
    () =>
      validateEnv({ DATABASE_URL: { required: true, type: "string" } }, {}),
    (error) => {
      assert.ok(error instanceof EnvValidationError);
      assert.equal(error.name, "EnvValidationError");
      assert.deepEqual(error.errors, [
        { key: "DATABASE_URL", message: "DATABASE_URL is required" }
      ]);
      return true;
    }
  );
});

test("rejects an invalid number and non-string/non-number values", () => {
  assert.throws(
    () => validateEnv({ PORT: { type: "number" } }, { PORT: "five-thousand" }),
    /PORT must be a valid number/
  );

  assert.throws(
    () => validateEnv({ PORT: { type: "number" } }, { PORT: true }),
    /PORT must be a valid number/
  );
});

test("checks numeric minimum and maximum", () => {
  assert.throws(
    () =>
      validateEnv(
        { PORT: { type: "number", min: 1, max: 65535 } },
        { PORT: "70000" }
      ),
    /PORT must be at most 65535/
  );
});

test("checks allowed values", () => {
  assert.throws(
    () =>
      validateEnv(
        {
          NODE_ENV: {
            type: "string",
            allowedValues: ["development", "test", "production"]
          }
        },
        { NODE_ENV: "staging" }
      ),
    /NODE_ENV must be one of/
  );
});

test("runs a custom validator", () => {
  const result = validateEnv(
    {
      APP_NAME: {
        type: "string",
        validate: (value) =>
          value.length >= 3 || "must contain at least 3 characters"
      }
    },
    { APP_NAME: "portal" }
  );

  assert.equal(result.APP_NAME, "portal");
});

test("ignores inherited object properties", () => {
  assert.throws(
    () =>
      validateEnv({ toString: { type: "string", required: true } }, {}),
    /toString is required/
  );
});

test("does not reveal a secret value in validation errors", () => {
  assert.throws(
    () =>
      validateEnv(
        { JWT_SECRET: { type: "number", required: true } },
        { JWT_SECRET: "do-not-print-this-secret" }
      ),
    (error) => {
      assert.match(error.message, /JWT_SECRET/);
      assert.doesNotMatch(error.message, /do-not-print-this-secret/);
      return true;
    }
  );
});

test("returns a frozen config object", () => {
  const config = validateEnv({ PORT: { type: "number", default: 3000 } }, {});
  assert.equal(Object.isFrozen(config), true);
});

test("redactConfig masks sensitive fields", () => {
  const schema = {
    PORT: { type: "number", default: 3000 },
    JWT_SECRET: { type: "string", required: true, sensitive: true }
  };
  const config = validateEnv(schema, { JWT_SECRET: "super-secret-token" });
  const safe = redactConfig(schema, config);

  assert.equal(safe.PORT, 3000);
  assert.equal(safe.JWT_SECRET, "[redacted]");
  assert.equal(Object.isFrozen(safe), true);
});

test("supports ESM import", async () => {
  const esmUrl = pathToFileURL(
    path.resolve(__dirname, "../src/index.mjs")
  ).href;
  const mod = await import(esmUrl);

  assert.equal(typeof mod.validateEnv, "function");
  assert.equal(typeof mod.redactConfig, "function");
  assert.equal(mod.EnvValidationError, EnvValidationError);
});
