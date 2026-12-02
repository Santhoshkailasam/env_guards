# env-guard-kit: Complete Beginner-to-Publishing Guide

A practical guide to building, testing, documenting, and publishing your
first npm package.

-   **Package:** `env-guard-kit`
-   **Purpose:** Validate Node.js environment variables before an
    application starts.
-   **Approach:** JavaScript, Node.js built-ins, zero runtime
    dependencies.
-   **Initial module format:** CommonJS
-   **Testing:** Node.js built-in test runner
-   **Publishing:** npm Registry
-   **Source control:** Git and GitHub (recommended)

------------------------------------------------------------------------

## 1. What are we building?

`env-guard-kit` is a small reusable Node.js library. It checks whether
the environment variables required by an application exist and whether
their values have the expected types or satisfy simple rules.

Example `.env` file:

``` env
PORT=5000
DATABASE_URL=postgresql://localhost:5432/example
JWT_SECRET=replace-this-with-a-long-random-secret
NODE_ENV=development
```

Node.js exposes environment variables through `process.env`:

``` js
console.log(process.env.PORT);
console.log(process.env.DATABASE_URL);
```

Environment variable values are normally strings. For example,
`process.env.PORT` is `"5000"`, not the number `5000`.

### The problem

An application may start even though a required setting is missing or
invalid. It might then fail later when it tries to connect to a database
or sign a token. That makes the original configuration problem harder to
identify.

### What our package does

It checks configuration at startup and returns a validated configuration
object. If required values are missing or invalid, it throws a clear
error before the application continues.

Example output:

``` text
Environment validation failed:
- DATABASE_URL is required
- PORT must be a valid number
```

### What it does not do

This package:

-   Does not host or deploy an application.
-   Does not create a database or connect to one.
-   Does not create, store, or manage secrets.
-   Does not load `.env` files by itself.
-   Does not replace secure secret storage provided by a hosting
    platform.

It only validates values that are already present in `process.env`.

------------------------------------------------------------------------

## 2. Where is it useful?

It can be used by Node.js applications that depend on configuration:

-   Express or other Node.js backend applications.
-   Background workers and scheduled jobs.
-   Command-line tools.
-   Applications running in Docker containers.
-   Applications deployed to cloud platforms such as AWS, Railway, or
    Render.
-   Microservices, where each service has its own configuration.

The same package can run on a developer's computer, a CI pipeline, or a
production server. The package itself does not need its own server.

------------------------------------------------------------------------

## 3. Technology stack

  -----------------------------------------------------------------------
  Technology                          Why it is used
  ----------------------------------- -----------------------------------
  JavaScript                          Implement the validation logic

  Node.js                             Run the package and its tests

  npm                                 Install dependencies and publish
                                      the package

  VS Code                             Edit the source code

  `node:test`                         Run automated tests without an
                                      extra test framework

  `node:assert/strict`                Check expected test results

  Git                                 Track source-code changes

  GitHub                              Host the repository and collaborate

  ESLint and Prettier                 Optional code-quality and
                                      formatting tools

  TypeScript declarations             Later provide editor/type support
                                      to TypeScript users
  -----------------------------------------------------------------------

No Express, React, database, VPS, domain, or hosting service is
required.

### Node.js version

Use a currently supported Node.js LTS release. This guide uses Node.js
built-in features (`node:test` and `--env-file`) and sets the package
minimum to Node.js 20 or newer. Before publishing, verify the minimum
version against the APIs actually used and test on that version.

Check installed tools:

``` bash
node -v
npm -v
git --version
```

------------------------------------------------------------------------

## 4. Understand the package workflow

1.  A developer creates a Node.js application.
2.  The application defines its required environment-variable schema.
3.  `env-guard-kit` reads values from `process.env`.
4.  It checks required values, types, defaults, and validation rules.
5.  It returns a configuration object if everything is valid.
6.  If validation fails, it throws a readable error.
7.  The developer installs the package from npm like any other
    dependency.

The npm Registry distributes the package. It does not execute the
package on behalf of users.

------------------------------------------------------------------------

## 5. Create the project

Open a terminal in VS Code, PowerShell, or Git Bash.

``` bash
mkdir env-guard-kit
cd env-guard-kit
npm init -y
```

Create this structure:

``` text
env-guard-kit/
├── src/
│   └── index.js
├── test/
│   └── index.test.js
├── .gitignore
├── package.json
├── README.md
└── LICENSE
```

Create the folders and files using VS Code Explorer, or use terminal
commands.

PowerShell:

``` powershell
New-Item -ItemType Directory -Force src, test
New-Item -ItemType File -Force src/index.js, test/index.test.js, .gitignore, README.md
```

Git Bash:

``` bash
mkdir -p src test
touch src/index.js test/index.test.js .gitignore README.md
```

------------------------------------------------------------------------

## 6. Define the first public API

We will begin with one function:

``` js
validateEnv(schema, source = process.env)
```

-   `schema` describes the configuration variables the application
    expects.
-   `source` is the object from which values are read. It defaults to
    `process.env`.
-   The optional `source` argument makes the function easier to test and
    reuse.
-   The function returns a new configuration object. It does not modify
    `process.env`.

Example schema:

``` js
const schema = {
  PORT: {
    type: "number",
    required: true,
    default: 3000,
    min: 1,
    max: 65535
  },
  DATABASE_URL: {
    type: "string",
    required: true
  },
  DEBUG: {
    type: "boolean",
    default: false
  }
};
```

Supported first-version rules:

  -----------------------------------------------------------------------
  Rule                                Meaning
  ----------------------------------- -----------------------------------
  `type: "string"`                    Return a string

  `type: "number"`                    Convert a valid numeric string to a
                                      number

  `type: "boolean"`                   Accept `true` or `false`
                                      (case-insensitive)

  `required: true`                    Report an error if no value or
                                      default is supplied

  `default`                           Use this value when the environment
                                      value is missing or empty

  `min`, `max`                        Numeric lower and upper bounds

  `allowedValues`                     Only accept one of the listed
                                      values

  `validate`                          Optional custom function returning
                                      `true` or an error message
  -----------------------------------------------------------------------

For this initial API, an empty string is treated as missing. A
whitespace-only string is also treated as missing. This behavior should
be documented clearly.

------------------------------------------------------------------------

## 7. Implement the package

Put this code in `src/index.js`:

``` js
"use strict";

function isMissing(value) {
  return value === undefined || value === null ||
    (typeof value === "string" && value.trim() === "");
}

function convertValue(key, value, rules, errors) {
  const type = rules.type || "string";

  if (type === "string") {
    if (typeof value !== "string") {
      errors.push(`${key} must be a string`);
      return undefined;
    }
    return value;
  }

  if (type === "number") {
    if (typeof value !== "number" && typeof value !== "string") {
      errors.push(`${key} must be a valid number`);
      return undefined;
    }

    const converted = typeof value === "number" ? value : Number(value);

    if (!Number.isFinite(converted)) {
      errors.push(`${key} must be a valid number`);
      return undefined;
    }

    if (rules.min !== undefined && converted < rules.min) {
      errors.push(`${key} must be at least ${rules.min}`);
    }

    if (rules.max !== undefined && converted > rules.max) {
      errors.push(`${key} must be at most ${rules.max}`);
    }

    return converted;
  }

  if (type === "boolean") {
    if (typeof value === "boolean") return value;

    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase();
      if (normalized === "true") return true;
      if (normalized === "false") return false;
    }

    errors.push(`${key} must be "true" or "false"`);
    return undefined;
  }

  errors.push(`${key} has an unsupported type: ${type}`);
  return undefined;
}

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
      errors.push(`${key} has an invalid schema definition`);
      continue;
    }

    let value = Object.hasOwn(source, key) ? source[key] : undefined;

    if (isMissing(value)) {
      if (rules.default !== undefined) {
        value = rules.default;
      } else if (rules.required) {
        errors.push(`${key} is required`);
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
      errors.push(`${key} must be one of: ${Array.isArray(rules.allowedValues)
        ? rules.allowedValues.join(", ")
        : "a valid allowedValues list"}`);
    }

    if (typeof rules.validate === "function") {
      try {
        const result = rules.validate(converted);
        if (result !== true) {
          errors.push(
            typeof result === "string"
              ? `${key} ${result}`
              : `${key} failed custom validation`
          );
        }
      } catch {
        errors.push(`${key} failed custom validation`);
      }
    }

    config[key] = converted;
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n- ${errors.join("\n- ")}`);
  }

  return config;
}

module.exports = { validateEnv };
```

### Important implementation notes

-   The function accepts an injectable `source` object. This avoids
    changing global environment variables during most tests.
-   Do not include actual secret values in error messages.
-   Do not log the complete configuration object in production; it may
    contain passwords, API keys, or tokens.
-   Defaults should be safe and intentional. Do not invent a default for
    a secret such as `JWT_SECRET`.
-   The initial implementation is deliberately small. Review and test
    edge cases before treating it as production-ready.

------------------------------------------------------------------------

## 8. Configure `package.json`

Replace the generated `package.json` with:

``` json
{
  "name": "env-guard-kit",
  "version": "1.0.0",
  "description": "Lightweight environment variable validation for Node.js",
  "main": "src/index.js",
  "type": "commonjs",
  "files": [
    "src",
    "README.md",
    "LICENSE"
  ],
  "keywords": [
    "environment",
    "env",
    "validation",
    "configuration",
    "nodejs"
  ],
  "author": "Your Name",
  "license": "MIT",
  "engines": {
    "node": ">=20"
  },
  "scripts": {
    "test": "node --test"
  }
}
```

Replace `Your Name` with the author name you want displayed.

The `files` field controls which files npm includes in the published
package. Check the final package contents before publishing.

### Package name availability

The npm package name must be available at publication time. A browser
page showing "not found" is a useful clue, but it is not a reservation
or guarantee. Another publisher could claim the name before you publish.

Check:

``` bash
npm view env-guard-kit
```

If npm reports that it cannot find the package, it may be available. The
final authority is npm's publication check.

------------------------------------------------------------------------

## 9. Add automated tests

Put this in `test/index.test.js`:

``` js
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateEnv } = require("../src");

test("converts a numeric environment value", () => {
  const result = validateEnv(
    { PORT: { type: "number", required: true } },
    { PORT: "5000" }
  );

  assert.equal(result.PORT, 5000);
});

test("uses a default when a value is missing", () => {
  const result = validateEnv(
    { PORT: { type: "number", default: 3000 } },
    {}
  );

  assert.equal(result.PORT, 3000);
});

test("converts true and false strings to booleans", () => {
  const result = validateEnv(
    { DEBUG: { type: "boolean" } },
    { DEBUG: "false" }
  );

  assert.equal(result.DEBUG, false);
});

test("reports a missing required variable", () => {
  assert.throws(
    () => validateEnv(
      { DATABASE_URL: { required: true, type: "string" } },
      {}
    ),
    /DATABASE_URL is required/
  );
});

test("rejects an invalid number", () => {
  assert.throws(
    () => validateEnv(
      { PORT: { type: "number" } },
      { PORT: "five-thousand" }
    ),
    /PORT must be a valid number/
  );
});

test("rejects boolean or object values for numeric fields", () => {
  assert.throws(
    () => validateEnv(
      { PORT: { type: "number" } },
      { PORT: true }
    ),
    /PORT must be a valid number/
  );
});

test("ignores inherited object properties", () => {
  assert.throws(
    () => validateEnv(
      { toString: { type: "string", required: true } },
      {}
    ),
    /toString is required/
  );
});

test("checks numeric minimum and maximum", () => {
  assert.throws(
    () => validateEnv(
      { PORT: { type: "number", min: 1, max: 65535 } },
      { PORT: "70000" }
    ),
    /PORT must be at most 65535/
  );
});

test("checks allowed values", () => {
  assert.throws(
    () => validateEnv(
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

test("does not reveal a secret value in validation errors", () => {
  assert.throws(
    () => validateEnv(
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
```

Run the tests:

``` bash
npm test
```

All tests should pass. If a test fails, fix the implementation before
moving forward.

Also test manually with missing variables, empty strings, whitespace,
invalid types, defaults, and custom validation.

------------------------------------------------------------------------

## 10. Use the package in a separate project

Testing in a separate project confirms that the package can be consumed
like a real npm dependency.

Create a sibling test application:

``` bash
cd ..
mkdir env-guard-demo
cd env-guard-demo
npm init -y
```

From the package directory, run:

``` bash
cd ../env-guard-kit
npm link
```

Then link it into the demo project:

``` bash
cd ../env-guard-demo
npm link env-guard-kit
```

Create `index.js` in `env-guard-demo`:

``` js
const { validateEnv } = require("env-guard-kit");

const config = validateEnv({
  PORT: {
    type: "number",
    required: true,
    default: 3000,
    min: 1,
    max: 65535
  },
  DATABASE_URL: {
    type: "string",
    required: true
  },
  NODE_ENV: {
    type: "string",
    default: "development",
    allowedValues: ["development", "test", "production"]
  }
});

console.log("Validated configuration:", {
  PORT: config.PORT,
  NODE_ENV: config.NODE_ENV,
  DATABASE_URL: "[configured]"
});
```

Run it with sample variables.

PowerShell:

``` powershell
$env:DATABASE_URL="postgresql://localhost:5432/example"
node index.js
```

Git Bash:

``` bash
DATABASE_URL="postgresql://localhost:5432/example" node index.js
```

The demo uses a sample database URL; it does not connect to a database.

`npm link` is for local development. It does not publish the package.

------------------------------------------------------------------------

## 11. Loading `.env` files

`env-guard-kit` validates `process.env`; it does not automatically read
`.env` files.

For a local application, load the `.env` file before calling
`validateEnv`. One common option is Node.js's built-in `--env-file`
flag (available in Node.js 20.6+):

``` bash
node --env-file=.env index.js
```

You can also use a separate `.env` loader such as `dotenv` in the
consuming application. The application should load the values first,
then call `validateEnv`.

On cloud platforms, environment variables are usually configured in the
service's environment/settings panel and injected into the running
process.

Never commit a real `.env` file containing secrets.

------------------------------------------------------------------------

## 12. Add `.gitignore`

Put this in `.gitignore`:

``` gitignore
node_modules/
.env
.env.*
!.env.example
coverage/
.npm/
.DS_Store
```

If you create `.env.example`, include only placeholder values, never
real secrets.

Example:

``` env
PORT=3000
DATABASE_URL=
JWT_SECRET=
NODE_ENV=development
```

------------------------------------------------------------------------

## 13. Write the README

The README is the package's main introduction on npm. Include:

-   What the package does.
-   Supported Node.js versions.
-   Installation instructions.
-   A working usage example.
-   Supported schema rules.
-   Error behavior.
-   Security notes.
-   License and contribution instructions.

A short starting README:

```` md
# env-guard-kit

Lightweight environment variable validation for Node.js.

## Install

```bash
npm install env-guard-kit
```

## Usage

``` js
const { validateEnv } = require("env-guard-kit");

const config = validateEnv({
  PORT: { type: "number", default: 3000 },
  DATABASE_URL: { type: "string", required: true },
  NODE_ENV: {
    type: "string",
    default: "development",
    allowedValues: ["development", "test", "production"]
  }
});

console.log(config.PORT);
```

## Features

-   Required variable checks
-   String, number, and boolean conversion
-   Default values
-   Numeric minimum and maximum
-   Allowed values
-   Custom validation functions
-   No runtime dependencies

## Security

Do not print the complete configuration object if it contains secrets.
Do not commit real `.env` files.

## License

MIT
````

The README usage example should be kept in sync with the actual code and release.

------------------------------------------------------------------------

## 14. Add an MIT license

Create a file named `LICENSE` and use the standard MIT license text from
the Open Source Initiative or choose another license that matches your
intentions.

The copyright line should identify the copyright holder and year. Do not
copy another project's copyright details.

License reference: <https://opensource.org/license/mit>

------------------------------------------------------------------------

## 15. Use Git and GitHub

Initialize Git in the package directory:

``` bash
git init
git add .
git commit -m "Initial env-guard-kit implementation"
```

Create a new repository on GitHub named `env-guard-kit`. Then connect it
using the repository URL GitHub provides:

``` bash
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

Replace the placeholder with your actual GitHub repository URL.

Do not commit `.env`, access tokens, passwords, or other secrets.

------------------------------------------------------------------------

## 16. Check the package before publishing

Run these checks from the package directory:

``` bash
npm test
npm pack --dry-run
npm pack
```

-   `npm test` runs the automated tests.
-   `npm pack --dry-run` previews the files npm will package.
-   `npm pack` creates a local `.tgz` archive so you can inspect and
    test the actual package artifact.

Check that the archive includes `src/index.js`, `package.json`,
`README.md`, and `LICENSE`, and does not include private files or test
secrets.

You can install the generated `.tgz` file into a separate demo project
to test the exact artifact that will be published.

Before a public release, also review: - The package name and
ownership. - The license and README. - The supported Node.js version. -
The API behavior and test coverage. - The package contents. - Whether
the package name or branding could confuse users about another project.

------------------------------------------------------------------------

## 17. Create an npm account and publish

Create an account at:

<https://www.npmjs.com/signup>

Then, from the package directory:

``` bash
npm login
npm whoami
```

`npm whoami` confirms which npm account is logged in.

Check the package name:

``` bash
npm view env-guard-kit
```

A not-found result does not reserve the name. npm checks name
availability during publication.

Publish the unscoped package:

``` bash
npm publish
```

Follow npm's authentication and any two-factor verification prompts.

If the name is already taken, choose a distinct name. Do not assume that
adding a random suffix is a good long-term package identity.

After successful publication, the package page will be:

<https://www.npmjs.com/package/env-guard-kit>

The package can then be installed by other developers:

``` bash
npm install env-guard-kit
```

Publishing is public and makes the published package available to other
users. Do not publish credentials, private source code, or sensitive
configuration.

------------------------------------------------------------------------

## 18. Update the package after publishing

npm package versions follow semantic versioning:

`MAJOR.MINOR.PATCH`

  Change type   Example             When to use
  ------------- ------------------- ---------------------------------
  Patch         `1.0.0` → `1.0.1`   Backward-compatible bug fix
  Minor         `1.0.0` → `1.1.0`   Backward-compatible new feature
  Major         `1.0.0` → `2.0.0`   Breaking API change

For example, after adding a backward-compatible feature:

``` bash
npm version minor
npm publish
git push --follow-tags
```

Only publish a new version after tests pass and the changes are
committed. Never overwrite an already-published version; publish a new
version number.

------------------------------------------------------------------------

## 19. Future improvements

Do not attempt every advanced feature in the first release. First make
the small API correct, predictable, and well-tested.

Possible future improvements:

1.  TypeScript declaration file (`.d.ts`).
2.  ESM support in addition to CommonJS.
3.  Better URL and email validation examples.
4.  Nested configuration support.
5.  More precise error objects and error codes.
6.  Improved documentation and examples.
7.  GitHub Actions to run tests on every push and pull request.
8.  Compatibility testing against supported Node.js versions.

Before adding each feature, define its expected behavior and write
tests.

### Important competitor research

Environment validation is an established category. Existing tools
include:

-   Zod: <https://zod.dev/>
-   Joi: <https://joi.dev/>
-   envalid: <https://github.com/af/envalid>

Our package should not claim to be the first environment validator. To
make it worthwhile, focus on a clear, small API, reliable behavior, good
documentation, useful error messages, and a well-defined audience.
Compare existing packages before claiming a feature is unique.

------------------------------------------------------------------------

## 20. Troubleshooting

### `npm` is not recognized

Node.js/npm may not be installed or may not be on your PATH. Install a
supported Node.js release, restart the terminal, and check:

``` bash
node -v
npm -v
```

### `npm test` reports no tests

Check that the test file is named `index.test.js` and is inside the
`test` folder. Run `npm test` from the package root.

### `npm view env-guard-kit` returns 404

The registry cannot find that package name. It may be available, but
only a successful publish confirms that you obtained it.

### `npm publish` reports that the name is taken

Choose another package name and update `package.json`, README examples,
and demo installation commands consistently.

### Local `npm link` does not work

Run `npm link` from the package root, then `npm link env-guard-kit` from
the demo application's root. Confirm that both directories use the same
Node/npm installation.

### A required variable is missing

Configure it in the shell, `.env` loader, CI environment, or hosting
platform before starting the application.

------------------------------------------------------------------------

## 21. Final project checklist

### Foundation

-   [ ] Install/check Node.js and npm.
-   [ ] Create the package folder.
-   [ ] Create the source and test folders.
-   [ ] Configure `package.json`.

### Development

-   [ ] Implement `validateEnv`.
-   [ ] Test required variables.
-   [ ] Test type conversion.
-   [ ] Test defaults and allowed values.
-   [ ] Test custom validation.
-   [ ] Check that errors never expose secret values.

### Documentation and source control

-   [ ] Write README examples.
-   [ ] Add an open-source license.
-   [ ] Add `.gitignore`.
-   [ ] Commit the source to Git.
-   [ ] Create a GitHub repository.

### Release

-   [ ] Run all tests.
-   [ ] Inspect `npm pack --dry-run`.
-   [ ] Test the packed archive in a separate project.
-   [ ] Confirm the npm package name.
-   [ ] Log in to npm.
-   [ ] Publish.
-   [ ] Verify the npm package page.
-   [ ] Test installation from npm.

------------------------------------------------------------------------

## 22. Official learning resources

-   Node.js: <https://nodejs.org/>
-   Node.js test runner: <https://nodejs.org/api/test.html>
-   npm documentation: <https://docs.npmjs.com/>
-   Creating and publishing public packages:
    <https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages>
-   npm package.json fields:
    <https://docs.npmjs.com/cli/configuring-npm/package-json>
-   Git: <https://git-scm.com/doc>
-   GitHub: <https://docs.github.com/>
-   TypeScript: <https://www.typescriptlang.org/docs/>

------------------------------------------------------------------------

## Recommended learning order

Work through the guide in this order rather than trying to publish
immediately:

1.  Understand environment variables and the package's purpose.
2.  Create the project and implement the first function.
3.  Run tests and fix every failure.
4.  Install the package locally in a separate demo project.
5.  Improve the implementation and documentation.
6.  Inspect the package archive.
7.  Publish to npm.
8.  Make a small improvement and publish a new version.

**Release reminder:** The sample implementation is a learning starting
point, not a security certification or a guarantee of production
readiness. Review the implementation, edge cases, supported Node.js
versions, tests, package contents, and documentation before publishing.
