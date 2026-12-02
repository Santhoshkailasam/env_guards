# env-guard-kit

Lightweight, zero-dependency environment variable validation for Node.js.

## Requirements

- Node.js 20 or newer

## Install

```bash
npm install env-guard-kit
```

## Usage

CommonJS:

```js
const { validateEnv } = require("env-guard-kit");

const config = validateEnv({
  PORT: { type: "number", default: 3000, min: 1, max: 65535 },
  DATABASE_URL: { type: "url", required: true, sensitive: true },
  JWT_SECRET: { type: "string", required: true, minLength: 32, sensitive: true },
  NODE_ENV: {
    type: "string",
    default: "development",
    allowedValues: ["development", "test", "production"]
  },
  DEBUG: { type: "boolean", default: false }
});

console.log(config.PORT);
```

ESM:

```js
import { validateEnv, redactConfig } from "env-guard-kit";
```

## Supported Schema Rules

- `type`: `"string"` (default), `"number"`, `"boolean"` (`"true"`, `"false"`, `"1"`, `"0"`), or `"url"`
- `required`: `boolean` — fails if missing or whitespace-only (unless `default` is set)
- `default`: fallback value when missing or whitespace-only
- `min`, `max`: numeric bounds (for `type: "number"`)
- `minLength`, `maxLength`: string length bounds (for `type: "string"`)
- `pattern`: `RegExp` to match against string values
- `allowedValues`: array of permitted values
- `validate`: `(value) => true | string` custom validator
- `sensitive`: `boolean` — marks a field to be masked by `redactConfig(schema, config)`

## Error Handling

`validateEnv` throws an `EnvValidationError` (a subclass of `Error`) with an `.errors` array containing `{ key, message }` entries. Secret values are never included in error messages.

## Security

- Do not log the complete configuration object if it contains secrets; use `redactConfig(schema, config)` for safe startup logs.
- Do not commit real `.env` files.

## Loading `.env` Files

`env-guard-kit` validates `process.env` and does not read `.env` files itself. Load your `.env` file before calling `validateEnv` (for example, using Node.js 20.6+'s built-in flag):

```bash
node --env-file=.env index.js
```

## Development & Publishing

Run tests and preview the package archive:

```bash
npm test
npm pack --dry-run
```

Before publishing to npm:

1. Update `"author"` in `package.json` and the copyright holder in `LICENSE`.
2. Check package name availability with `npm view env-guard-kit`.
3. Optionally test the packed tarball (`npm pack`) in a separate project.
4. Commit and push your changes to GitHub, then run `npm login` and `npm publish`.

## License

MIT
