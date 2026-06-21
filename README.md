# json-sec

[![CI](https://github.com/ajimae/json-sec/actions/workflows/release.yml/badge.svg)](https://github.com/ajimae/json-sec/actions/workflows/release.yml)
![Node Version](https://img.shields.io/badge/node-%3E%3D18-brightgreen)
![TypeScript](https://img.shields.io/badge/typescript-6-blue)
[![Coverage](https://codecov.io/gh/ajimae/json-sec/branch/master/graph/badge.svg)](https://codecov.io/gh/ajimae/json-sec)

[![Release](https://img.shields.io/github/v/release/ajimae/json-sec)](https://github.com/ajimae/json-sec/releases)
[![Code Size](https://img.shields.io/github/languages/code-size/ajimae/json-sec)](https://github.com/ajimae/json-sec)
[![Issues](https://img.shields.io/github/issues/ajimae/json-sec)](https://github.com/ajimae/json-sec/issues)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**_json-sec_** is a lightweight payload encryption and decryption module for Node.js. It uses `AES-256-CBC` for encryption and `HMAC-SHA256` for signing, producing URL-safe base64url tokens. Designed for securing sensitive JSON payloads in transit or at rest.

## Contents

- [json-sec](#json-sec)
  - [Contents](#contents)
  - [Getting Started](#getting-started)
    - [Installation](#installation)
    - [Build](#build)
  - [Documentation](#documentation)
    - [Key Management](#key-management)
    - [Encoding](#encoding)
    - [Decoding](#decoding)
    - [Example](#example)
    - [Token Format](#token-format)
  - [Testing](#testing)
    - [Test Scripts](#test-scripts)
    - [Coverage](#coverage)
  - [Built With](#built-with)
  - [Contributing](#contributing)
  - [License](#license)

## Getting Started

### Installation

```bash
yarn install json-sec
```

## Documentation

### Key Management

The project uses a [derived-key](example/token-test.ts) approach from a master secret. Set the `JSON_SEC_SECRET` environment variable to a fixed value for deterministic, persistent keys across processes:

```bash
export JSON_SEC_SECRET="your-64-char-hex-secret"
```

If no secret is provided, a random one is generated at module load time (tokens will only be decodable within the same process).

The master secret is used to derive two independent keys:

- **Signing key** (`skey`) — for HMAC-SHA256 signature
- **Encryption key** (`ekey`) — for AES-256-CBC encryption

```ts
// utils.ts
function deriveKey(label: string, length: number): Buffer {...}
```

then

```ts
import { encode, decode } from "json-sec";

const keysets = {
  "1": {
    id: "1",
    skey: deriveKey("signing", 32),
    ekey: deriveKey("encryption", 32),
  },
};
```

### Encoding

Encodes a JSON-serializable payload into a URL-safe token:

```ts
import { encode, type Keyset } from "json-sec";

const payload = { userId: 42, role: "admin" };
const keyset: Keyset = {
  id: "1",
  skey: deriveKey("signing", 32),
  ekey: deriveKey("encryption", 32),
};

const token = encode(payload, keyset);
console.log(token); // eyJraWQiOiIxIn0.8v148Y2s... (base64url-encoded)
```

### Decoding

Decodes a token back to the original payload, verifying the HMAC signature and decrypting the ciphertext:

```ts
import { decode, type Keysets } from "json-sec";

const keysets: Keysets = {
  "1": {
    id: "1",
    skey: deriveKey("signing", 32),
    ekey: deriveKey("encryption", 32),
  },
  "2": {
    ...
  }
};

const result = decode(token, keysets);
console.log(result);
// { id: "1", payload: { userId: 42, role: "admin" } }
```

### Example

A full runnable example is available in the [`example/`](example) directory:

```bash
export JSON_SEC_SECRET="my-development-secret"
node --experimental-strip-types example/token-test.ts encode
node --experimental-strip-types example/token-test.ts decode
```

### Token Format

Tokens are dot-separated (`"."`) base64url-encoded segments:

```
{header}.{ciphertext}.{iv}.{signature}
```

| Segment      | Description                                                      |
| ------------ | ---------------------------------------------------------------- |
| `header`     | JSON `{ kid: "<keyset-id>" }` — identifies which keyset was used |
| `ciphertext` | AES-256-CBC encrypted JSON payload                               |
| `iv`         | 16-byte initialization vector                                    |
| `signature`  | HMAC-SHA256 of `ciphertext + iv`                                 |

| Method                     | Parameters                                                                                      | Returns                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `encode(payload, keyset)`  | `payload: Payload` — JSON-serializable object<br>`keyset: Keyset` — encryption and signing keys | `string` — URL-safe token                            |
| `decode(payload, keysets)` | `payload: string` — encoded token<br>`keysets: Keysets` — map of key IDs to Keysets             | `DecodedResult` — `{ id: string, payload: Payload }` |

```ts
interface Keyset {
  id: string;
  skey: Buffer; // HMAC signing key (32 bytes)
  ekey: Buffer; // AES-256-CBC encryption key (32 bytes)
}

interface Keysets {
  [id: string]: Keyset;
}

interface Payload {
  [key: string]: unknown;
}

interface DecodedResult {
  id: string;
  payload: Payload;
}
```

## Testing

```bash
yarn test
```

### Test Scripts

| Script               | Description                                 |
| -------------------- | ------------------------------------------- |
| `yarn test`          | Run tests with spec reporter                |
| `yarn test:watch`    | Watch mode, re-runs on file changes         |
| `yarn test:coverage` | Run with code coverage (HTML + LCOV + text) |

### Coverage

Coverage is generated via [`c8`](https://github.com/bcoe/c8) into the `coverage/` directory:

- `coverage/lcov.info` — LCOV format (CI integration)
- `coverage/index.html` — Interactive HTML report
- Terminal text summary on stdout

## Built With

- [TypeScript](https://www.typescriptlang.org/) — type-safe development
- [esbuild](https://esbuild.github.io/) — fast bundling and minification
- [c8](https://github.com/bcoe/c8) — V8-powered code coverage
- Node.js built-in [`node:crypto`](https://nodejs.org/api/crypto.html) — AES-256-CBC, HMAC-SHA256, timing-safe comparison

## Development

Clone this repository

```git
git clone https://github.com/ajimae/json-sec
cd json-sec
```

### Install dependencies

```
yarn install --frozen-lockfile
```

### Build

```bash
yarn build
```

This produces:

- dist/index.cjs - CommonJS bundle (bundled + minified via esbuild)
- dist/index.mjs - ESM bundle (bundled + minified via esbuild)
- dist/index.d.ts - TypeScript declarations

## Contributing

Fork the repository, make your changes, and submit a pull request.

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

## Attributes

The package is a fork from the original (unmaintained) [jsec](https://www.npmjs.com/package/jsec) package. This fork is aimed at deprecating old modules and updating the code to TypeScript.
