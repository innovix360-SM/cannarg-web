// Contratos de vinculación (médico-ONG) y adhesión (paciente-ONG).
// El texto se genera en el cliente, se hashea con SHA-256 y se firma con ECDSA P-256.

import { computeTextHash, importPrivateKey, signHash } from "./reprocannCrypto";

const SIGNER_URL = "https://cannarg-sign.workers.dev/sign";

export const CONTRACT_TYPE_LABELS = {
  doctor_ong: "Vinculación médico-ONG",
  patient_ong: "Adhesión paciente-ONG",
};

export function buildContractFile(c) {
  return [
    c.contract_text,
    "",
    "— — — — — — — — — — — — — — — —",
    "REGISTRO DE FIRMA DIGITAL",
    `Firmante: ${c.party_name} (${c.party_email || "—"})`,
    `ONG: ${c.ong_name}`,
    `Tipo: ${CONTRACT_TYPE_LABELS[c.contract_type] || c.contract_type}`,
    `Fecha de firma: ${c.signed_at ? new Date(c.signed_at).toLocaleString("es-AR") : "—"}`,
    `Hash SHA-256: ${c.document_hash || "—"}`,
    `Firma ECDSA (base64): ${c.signature || "—"}`,
    `Clave pública (JWK): ${c.public_key || "—"}`,
    `Firma del servidor (HMAC): ${c.server_signature || "—"}`,
    `Transacción Solana: ${c.solana_tx_id || "—"}`,
  ].join("\n");
}

export function buildContractText({ contractType, party = {}, ong }) {
  const today = new Date().toLocaleDateString("es-AR", { dateStyle: "long" });
  const domicilio = [party.city, party.province].filter(Boolean).join(", ") || "—";

  if (contractType === "doctor_ong") {
    return [
      "CONTRATO DE VINCULACIÓN PROFESIONAL",
      "",
      `Entre ${ong?.name || "—"} (en adelante "la ONG") y el/la profesional médico/a ${party.full_name || "—"}, matrícula ${party.matricula || "—"}, especialidad ${party.specialty || "—"}, con domicilio en ${domicilio}, se celebra el presente contrato de vinculación.`,
      "",
      "PRIMERA. El/la profesional se incorpora al cuerpo médico de la ONG para la atención de pacientes del programa REPROCANN (Ley 27.350).",
      "SEGUNDA. El/la profesional se compromete a evaluar a los pacientes derivados por la ONG, emitir los certificados médicos correspondientes y realizar la gestión de alta en el REPROCANN.",
      "TERCERA. La ONG se compromete a derivar pacientes al profesional y a abonar los honorarios acordados por consulta.",
      "CUARTA. Ambas partes mantendrán la confidencialidad de los datos de salud de los pacientes, conforme a la Ley 25.326.",
      "",
      `Fecha: ${today}`,
    ].join("\n");
  }

  return [
    "CONTRATO DE ADHESIÓN Y CESIÓN DE METROS DE CULTIVO",
    "",
    `Entre ${ong?.name || "—"} (en adelante "la ONG") y el/la paciente ${party.full_name || "—"}, DNI ${party.dni_number || "—"}, con domicilio en ${domicilio}, se celebra el presente contrato.`,
    "",
    "PRIMERA. El/la paciente cede a la ONG los metros cuadrados de cultivo autorizados en su credencial REPROCANN, con el fin de que la ONG produzca el cannabis medicinal destinado exclusivamente a su tratamiento.",
    "SEGUNDA. El/la paciente presta su consentimiento expreso para que el/la médico/a asignado/a por la ONG realice la gestión de alta en el REPROCANN y todos los trámites vinculados.",
    "TERCERA. El/la paciente declara ser mayor de edad y contar con indicación médica para el uso de cannabis medicinal.",
    "CUARTA. Los datos personales y de salud serán tratados con confidencialidad conforme a la Ley 25.326.",
    "",
    `Fecha: ${today}`,
  ].join("\n");
}

export async function signContract({ contractType, party, ong, privateKeyJwk, publicKeyJwk }) {
  const contract_text = buildContractText({ contractType, party, ong });
  const document_hash = await computeTextHash(contract_text);
  const privateKey = await importPrivateKey(privateKeyJwk);
  const signature = await signHash(privateKey, document_hash);

  let server_signature = null;
  let solana_tx_id = null;
  try {
    const resp = await fetch(SIGNER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_hash,
        doctor_signature: signature,
        doctor_id: party.id,
        public_key: publicKeyJwk,
        contract_type: contractType,
      }),
    });
    if (resp.ok) {
      const data = await resp.json();
      server_signature = data.server_signature || null;
      solana_tx_id = data.solana_tx_id || null;
    }
  } catch (err) {
    console.warn("No se pudo anclar el contrato en Solana:", err);
  }

  return {
    contract_type: contractType,
    party_id: party.id,
    party_name: party.full_name,
    party_email: party.email,
    ong_id: ong.id,
    ong_name: ong.name,
    contract_text,
    document_hash,
    signature,
    public_key: publicKeyJwk,
    server_signature,
    solana_tx_id,
    signed_at: new Date().toISOString(),
    status: "signed",
  };
}