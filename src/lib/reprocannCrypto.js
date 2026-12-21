// WebCrypto helpers for REPROCANN certificate signing.
// All private keys are generated and used in the browser — never sent to the server.

const ECDSA_PARAMS = { name: "ECDSA", namedCurve: "P-256" };

export async function generateKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    ECDSA_PARAMS,
    true,
    ["sign", "verify"]
  );
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.privateKey);
  return {
    publicKeyJwk: JSON.stringify(publicKeyJwk),
    privateKeyJwk,
  };
}

export async function importPrivateKey(jwk) {
  return crypto.subtle.importKey("jwk", jwk, ECDSA_PARAMS, false, ["sign"]);
}

export async function computeFileHash(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeTextHash(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signHash(privateKey, hashHex) {
  const data = new TextEncoder().encode(hashHex);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    data
  );
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

export function downloadPrivateKey(privateKeyJwk, filename = "cannarg_clave_privada.json") {
  const blob = new Blob([JSON.stringify(privateKeyJwk, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function readJsonFile(file) {
  const text = await file.text();
  return JSON.parse(text);
}

export function truncateHash(hash, head = 10, tail = 8) {
  if (!hash) return "";
  if (hash.length <= head + tail) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}