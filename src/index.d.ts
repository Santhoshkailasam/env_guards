export interface EnvErrorItem {
  key: string;
  message: string;
}

export declare class EnvValidationError extends Error {
  readonly errors: EnvErrorItem[];
  constructor(errors: EnvErrorItem[]);
}

export type EnvRuleType = "string" | "number" | "boolean" | "url";

export interface BaseRule<T> {
  type?: EnvRuleType;
  required?: boolean;
  default?: T;
  allowedValues?: readonly T[];
  validate?: (value: T) => true | string;
  sensitive?: boolean;
}

export interface StringRule extends BaseRule<string> {
  type?: "string";
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
}

export interface UrlRule extends BaseRule<string> {
  type: "url";
}

export interface NumberRule extends BaseRule<number> {
  type: "number";
  min?: number;
  max?: number;
}

export interface BooleanRule extends BaseRule<boolean> {
  type: "boolean";
}

export type EnvRule = StringRule | UrlRule | NumberRule | BooleanRule;

export type EnvSchema = Record<string, EnvRule>;

type InferRuleValue<R extends EnvRule> = R extends NumberRule
  ? number
  : R extends BooleanRule
    ? boolean
    : string;

type IsPresent<R extends EnvRule> = R["required"] extends true
  ? true
  : R["default"] extends undefined
    ? false
    : true;

export type InferEnvConfig<S extends EnvSchema> = {
  readonly [K in keyof S]: IsPresent<S[K]> extends true
    ? InferRuleValue<S[K]>
    : InferRuleValue<S[K]> | undefined;
};

export declare function validateEnv<S extends EnvSchema>(
  schema: S,
  source?: Record<string, unknown>
): InferEnvConfig<S>;

export declare function redactConfig<S extends EnvSchema>(
  schema: S,
  config: Record<string, unknown>
): Record<string, unknown>;
