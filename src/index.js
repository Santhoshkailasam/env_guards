"use strict";

/**
 * Error thrown when one or more environment variables fail validation.
 */
class EnvValidationError extends Error {
  /**
   * @param {Array<{ key: string, message: string }>} errors
   */
  constructor(errors) {
    const lines = errors.map((entry) => entry.message);
    super(`Environment validation failed:\n- ${lines.join("\n- ")}`);
    this.name = "EnvValidationError";
    this.errors = errors;
  }
}

function isMissing(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

function pushError(errors, key, message) {
  errors.push({ key, message });
}

function convertString(key, value, rules, errors) {
  if (typeof value !== "string") {
    pushError(errors, key, `${key} must be a string`);
    return undefined;
  }

  if (rules.minLength !== undefined && value.length < rules.minLength) {
    pushError(
      errors,
      key,
      `${key} must be at least ${rules.minLength} characters`
    );
  }

  if (rules.maxLength !== undefined && value.length > rules.maxLength) {
    pushError(
      errors,
      key,
      `${key} must be at most ${rules.maxLength} characters`
    );
  }

  if (rules.pattern instanceof RegExp) {
    if (rules.pattern.global || rules.pattern.sticky) {
      rules.pattern.lastIndex = 0;
    }
    if (!rules.pattern.test(value)) {
      pushError(errors, key, `${key} does not match the required format`);
    }
  }

  return value;
}

function convertNumber(key, value, rules, errors) {
  if (typeof value !== "number" && typeof value !== "string") {
    pushError(errors, key, `${key} must be a valid number`);
    return undefined;
  }

  const converted = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(converted)) {
    pushError(errors, key, `${key} must be a valid number`);
    return undefined;
  }

  if (rules.min !== undefined && converted < rules.min) {
    pushError(errors, key, `${key} must be at least ${rules.min}`);
  }

  if (rules.max !== undefined && converted > rules.max) {
    pushError(errors, key, `${key} must be at most ${rules.max}`);
  }

  return converted;
}

const BOOLEAN_MAP = {
  true: true,
  "1": true,
  false: false,
  "0": false
};

function convertBoolean(key, value, _rules, errors) {
  if (typeof value === "boolean") return value;

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (Object.hasOwn(BOOLEAN_MAP, normalized)) {
      return BOOLEAN_MAP[normalized];
    }
  }

  pushError(errors, key, `${key} must be "true", "false", "1", or "0"`);
  return undefined;
}

function convertUrl(key, value, _rules, errors) {
  if (typeof value !== "string") {
    pushError(errors, key, `${key} must be a valid URL`);
    return undefined;
  }

  try {
    new URL(value);
    return value;
  } catch {
    pushError(errors, key, `${key} must be a valid URL`);
    return undefined;
  }
}

const TYPE_CONVERTERS = {
  string: convertString,
  number: convertNumber,
  boolean: convertBoolean,
  url: convertUrl
};

function convertValue(key, value, rules, errors) {
  const type = rules.type || "string";
  const converter = Object.hasOwn(TYPE_CONVERTERS, type)
    ? TYPE_CONVERTERS[type]
    : null;

  if (!converter) {
    pushError(errors, key, `${key} has an unsupported type: ${type}`);
    return undefined;
  }

  return converter(key, value, rules, errors);
}

/**
 * Validate and convert environment variables against a schema.
 *
 * @param {Record<string, object>} schema
 * @param {Record<string, unknown>} [source=process.env]
 * @returns {Readonly<Record<string, unknown>>}
 */
function validateEnv(schema, source = process.env) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    throw new TypeError("Environment schema must be an object");
  }

  if (!source || typeof source !== "object") {
    throw new TypeError("Environment source must be an object");
  }

  const errors = [];
  const config = {};

  for (const [key, rules] of Object.entries(schema)) {
    if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
      pushError(errors, key, `${key} has an invalid schema definition`);
      continue;
    }

    let value = Object.hasOwn(source, key) ? source[key] : undefined;

    if (isMissing(value)) {
      if (rules.default !== undefined) {
        value = rules.default;
      } else if (rules.required) {
        pushError(errors, key, `${key} is required`);
        continue;
      } else {
        continue;
      }
    }

    const converted = convertValue(key, value, rules, errors);

    if (converted === undefined) {
      continue;
    }

    if (
      rules.allowedValues !== undefined &&
      (!Array.isArray(rules.allowedValues) ||
        !rules.allowedValues.includes(converted))
    ) {
      const expected = Array.isArray(rules.allowedValues)
        ? rules.allowedValues.join(", ")
        : "a valid allowedValues list";
      pushError(errors, key, `${key} must be one of: ${expected}`);
    }

    if (typeof rules.validate === "function") {
      try {
        const result = rules.validate(converted);
        if (result !== true) {
          pushError(
            errors,
            key,
            typeof result === "string"
              ? `${key} ${result}`
              : `${key} failed custom validation`
          );
        }
      } catch {
        pushError(errors, key, `${key} failed custom validation`);
      }
    }

    config[key] = converted;
  }

  if (errors.length > 0) {
    throw new EnvValidationError(errors);
  }

  return Object.freeze(config);
}

/**
 * Return a frozen copy of config with sensitive fields masked for safe logging.
 *
 * @param {Record<string, { sensitive?: boolean }>} schema
 * @param {Record<string, unknown>} config
 * @returns {Readonly<Record<string, unknown>>}
 */
function redactConfig(schema, config) {
  const safe = {};

  for (const [key, value] of Object.entries(config)) {
    const isSensitive = Boolean(
      schema &&
        Object.hasOwn(schema, key) &&
        schema[key] &&
        schema[key].sensitive
    );
    safe[key] = isSensitive ? "[redacted]" : value;
  }

  return Object.freeze(safe);
}

module.exports = {
  EnvValidationError,
  validateEnv,
  redactConfig
};
