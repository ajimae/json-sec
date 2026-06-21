import { randomBytes, createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from "node:crypto";

interface Keyset {
  id: string;
  skey: Buffer;
  ekey: Buffer;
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

interface EncodeHeader {
  kid: string;
}

function encode(payload: Payload, keyset: Keyset): string {
  const header: EncodeHeader = { kid: keyset.id };
  const headerBuf = Buffer.from(JSON.stringify(header));
  const plaintextBuf = Buffer.from(JSON.stringify(payload));
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-cbc", keyset.ekey, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextBuf), cipher.final()]);
  const sig = createHmac("sha256", keyset.skey).update(encrypted).update(iv).digest();

  const parts = [headerBuf, encrypted, iv, sig].map((b) => b.toString("base64url"));
  return parts.join(".");
}

function decode(payload: string, keysets: Keysets): DecodedResult {
  const tokens = payload.split(".");
  if (tokens.length !== 4) throw new Error("Malformed payload.");

  const [headerB64, encryptedB64, ivB64, sigB64] = tokens;

  let header: EncodeHeader;
  let encrypted: Buffer;
  let iv: Buffer;
  let sig: Buffer;
  try {
    header = JSON.parse(
      Buffer.from(headerB64, "base64url").toString("utf-8"),
    );
    encrypted = Buffer.from(encryptedB64, "base64url");
    iv = Buffer.from(ivB64, "base64url");
    sig = Buffer.from(sigB64, "base64url");
  } catch {
    throw new Error("Malformed payload.");
  }

  if (!header?.kid) throw new Error("Malformed payload.");

  const keyset = keysets[header.kid];
  if (!keyset) throw new Error("Payload protected with unsupported keyset.");

  const actualSig = createHmac("sha256", keyset.skey)
    .update(encrypted)
    .update(iv)
    .digest();

  if (!timingSafeEqual(actualSig, sig)) {
    throw new Error("Signatures do not match.");
  }

  const decipher = createDecipheriv("aes-256-cbc", keyset.ekey, iv);
  let plaintext: Payload;
  try {
    plaintext = JSON.parse(
      Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
        "utf-8",
      ),
    );
  } catch {
    throw new Error("Payload decryption failed.");
  }

  return { id: header.kid, payload: plaintext };
}

export { encode, decode };
export type { Keyset, Keysets, Payload, DecodedResult };
