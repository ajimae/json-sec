const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { randomBytes } = require("node:crypto")
const { encode, decode } = require("../dist/index.cjs")

const defaultKeysets = {
  "1": {
    id: "1",
    skey: Buffer.from("signaturekey"),
    ekey: randomBytes(32),
  },
  "2": {
    id: "2",
    skey: Buffer.from("other-signature-key"),
    ekey: randomBytes(32),
  },
};

describe("encode / decode roundtrip", () => {
  it("encodes and decodes a basic payload", () => {
    const payload = { name: "test", value: 42 };
    const token = encode(payload, defaultKeysets["1"]);
    const result = decode(token, defaultKeysets);
    assert.deepEqual(result, { id: "1", payload });
  });

  it("encodes and decodes a deeply nested payload", () => {
    const payload = {
      level1: { level2: { level3: { value: "deep" } } },
    };
    const token = encode(payload, defaultKeysets["1"]);
    const result = decode(token, defaultKeysets);
    assert.deepEqual(result, { id: "1", payload });
  });

  it("encodes and decodes an empty object", () => {
    const payload = {};
    const token = encode(payload, defaultKeysets["1"]);
    const result = decode(token, defaultKeysets);
    assert.deepEqual(result, { id: "1", payload });
  });

  it("encodes and decodes payload with unicode", () => {
    const payload = { text: "héllo 世界 🔐" };
    const token = encode(payload, defaultKeysets["1"]);
    const result = decode(token, defaultKeysets);
    assert.deepEqual(result, { id: "1", payload });
  });

  it("encodes and decodes payload with arrays and nulls", () => {
    const payload = { list: [1, "two", null, false] };
    const token = encode(payload, defaultKeysets["1"]);
    const result = decode(token, defaultKeysets);
    assert.deepEqual(result, { id: "1", payload });
  });

  it("encodes with one keyset and decodes with the same keyset", () => {
    const payload = { msg: "hello" };
    const token = encode(payload, defaultKeysets["2"]);
    const result = decode(token, defaultKeysets);
    assert.equal(result.id, "2");
    assert.deepEqual(result.payload, payload);
  });

  it("produces different tokens for the same payload (random IV)", () => {
    const payload = { x: 1 };
    const token1 = encode(payload, defaultKeysets["1"]);
    const token2 = encode(payload, defaultKeysets["1"]);
    assert.notEqual(token1, token2);
    assert.deepEqual(decode(token1, defaultKeysets), decode(token2, defaultKeysets));
  });
});

describe("decode error handling", () => {
  it("throws on malformed payload (fewer than 4 parts)", () => {
    assert.throws(() => decode("a.b.c", defaultKeysets), /Malformed payload\./);
  });

  it("throws on malformed payload (more than 4 parts)", () => {
    assert.throws(() => decode("a.b.c.d.e", defaultKeysets), /Malformed payload\./);
  });

  it("throws on malformed payload (invalid base64url)", () => {
    assert.throws(() => decode("!!!.!!.!.!", defaultKeysets), /Malformed payload\./);
  });

  it("throws on malformed payload (invalid JSON header)", () => {
    const bad = "not-json".split(".").map((s) => Buffer.from(s).toString("base64url")).join(".");
    assert.throws(() => decode(bad + ".d.e.f", defaultKeysets), /Malformed payload\./);
  });

  it("throws on payload with missing kid in header", () => {
    const badHeader = Buffer.from(JSON.stringify({})).toString("base64url");
    const rest = [Buffer.from("a"), randomBytes(16), randomBytes(32)].map((b) => b.toString("base64url"));
    const token = [badHeader, ...rest].join(".");
    assert.throws(() => decode(token, defaultKeysets), /Malformed payload\./);
  });

  it("throws for unsupported keyset id", () => {
    const payload = { foo: "bar" };
    const token = encode(payload, { id: "unknown", skey: Buffer.from("k"), ekey: randomBytes(32) });
    assert.throws(() => decode(token, defaultKeysets), /unsupported keyset/);
  });

  it("throws when signature does not match (tampered ciphertext)", () => {
    const payload = { secret: 123 };
    const keyset = defaultKeysets["1"];
    const token = encode(payload, keyset);
    const parts = token.split(".");
    const tamperedCipher = Buffer.from("tampered").toString("base64url");
    const tamperedToken = [parts[0], tamperedCipher, parts[2], parts[3]].join(".");
    assert.throws(() => decode(tamperedToken, defaultKeysets), /Signatures do not match\./);
  });

  it("throws when signature does not match (tampered IV)", () => {
    const payload = { secret: 123 };
    const keyset = defaultKeysets["1"];
    const token = encode(payload, keyset);
    const parts = token.split(".");
    const tamperedIv = Buffer.from("tamperediv").toString("base64url");
    const tamperedToken = [parts[0], parts[1], tamperedIv, parts[3]].join(".");
    assert.throws(() => decode(tamperedToken, defaultKeysets), /Signatures do not match\./);
  });

  it("throws when decoded with a keyset with a different signing key", () => {
    const payload = { x: 1 };
    const token = encode(payload, defaultKeysets["1"]);
    const wrongKeysets = {
      "1": { id: "1", skey: Buffer.from("wrong-signing-key"), ekey: defaultKeysets["1"].ekey },
    };
    assert.throws(() => decode(token, wrongKeysets), /Signatures do not match\./);
  });

  it("throws on decryption failure (wrong encryption key)", () => {
    const payload = { x: 1 };
    const token = encode(payload, defaultKeysets["1"]);
    const wrongKeysets = {
      "1": { id: "1", skey: defaultKeysets["1"].skey, ekey: randomBytes(32) },
    };
    assert.throws(() => decode(token, wrongKeysets), /Payload decryption failed\./);
  });
});
