// Contratos de vinculación (médico-ONG) y adhesión (paciente-ONG).
// El texto se genera en el cliente, se hashea con SHA-256 y se firma con ECDSA P-256.

import { computeTextHash, importPrivateKey, signHash } from "./reprocannCrypto";

const SIGNER_URL = "https://cannarg-sign.workers.dev/sign";

export const CONTRACT_TYPE_LABELS = {
  doctor_ong:                  "Vinculación médico-ONG",
  patient_ong:                 "Adhesión paciente-ONG",
  formulario_incorporacion:    "Formulario de Incorporación",
  cesion_derechos:             "Cesión de Derechos de Cultivo",
  consentimiento_bilateral:    "Consentimiento Bilateral",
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

// ── Textos de documentos del paciente ─────────────────────────────────────────

export function buildFormularioText({ patient, ong }) {
  const today = new Date().toLocaleDateString("es-AR", { dateStyle: "long" });
  const domicilio = [patient.city, patient.province].filter(Boolean).join(", ") || "—";
  const programa = patient.programa === "mendocann" ? "REPRO-MENDOZA (Res. 151/2026)"
    : patient.programa === "reprocann" ? "REPROCANN (Ley 27.350)"
    : "Sin programa oficial";
  const nroCredencial = patient.mendocann_number || patient.reprocann_number || "—";

  return [
    "FORMULARIO DE INCORPORACIÓN A LA ONG",
    `ONG: ${ong?.name || "—"}`,
    "",
    `Fecha: ${today}`,
    "",
    "DATOS DEL PACIENTE",
    `Apellido y nombre: ${patient.full_name || "—"}`,
    `DNI: ${patient.dni_number || "—"}`,
    `Fecha de nacimiento: ${patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString("es-AR") : "—"}`,
    `Domicilio: ${domicilio}`,
    `Teléfono / celular: ${patient.phone || "—"}`,
    `Email: ${patient.email || "—"}`,
    "",
    "DATOS DE CULTIVO",
    `Domicilio fijo donde se cultivará (sede de la ONG): ${patient.ong_domicilio || "—"}`,
    `Programa: ${programa}`,
    `N° de credencial: ${nroCredencial}`,
    `Condición médica: ${patient.medical_condition || "—"}`,
    `Tipo de cultivo: Colectivo · Cultivo delegado a la ONG`,
    "",
    "DECLARACIÓN",
    "El/la abajo firmante declara que los datos consignados son verídicos, que cuenta con",
    "indicación médica para el uso de cannabis medicinal y que autoriza a la ONG a gestionar",
    "el cultivo colectivo en el domicilio fijo indicado.",
    "",
    `Mendoza, ${today}`,
  ].join("\n");
}

export function buildCesionText({ patient, ong }) {
  const today = new Date().toLocaleDateString("es-AR", { dateStyle: "long" });
  const domicilio = [patient.city, patient.province].filter(Boolean).join(", ") || "—";
  const programa = patient.programa === "mendocann" ? "REPRO-MENDOZA (Res. 151/2026)"
    : "REPROCANN (Ley 27.350)";

  return [
    "CESIÓN DE DERECHOS DE CULTIVO",
    "",
    `Entre ${ong?.name || "—"} (en adelante "la ONG") y el/la paciente ${patient.full_name || "—"},`,
    `DNI ${patient.dni_number || "—"}, con domicilio en ${domicilio}, se celebra la siguiente cesión:`,
    "",
    "PRIMERA · OBJETO",
    `El/la paciente cede a la ONG los derechos de cultivo autorizados en su credencial ${programa},`,
    `a fin de que la ONG produzca el cannabis medicinal destinado exclusivamente a su tratamiento.`,
    "El cultivo se realizará en el domicilio fijo de la ONG, bajo la responsabilidad de la organización.",
    "",
    "SEGUNDA · DESTINO EXCLUSIVO",
    "El cannabis medicinal producido en virtud de esta cesión será utilizado únicamente para",
    "el tratamiento del paciente cedente y no podrá ser comercializado ni transferido a terceros.",
    "",
    "TERCERA · VIGENCIA",
    "La presente cesión tendrá vigencia mientras se mantenga la credencial habilitante del paciente",
    "y la inscripción de la ONG en el programa correspondiente.",
    "",
    "CUARTA · CONFIDENCIALIDAD",
    "Los datos personales y de salud del paciente son tratados con confidencialidad conforme",
    "a la Ley de Protección de Datos Personales N° 25.326.",
    "",
    `Mendoza, ${today}`,
  ].join("\n");
}

export function buildConsentimientoBilateralText({ patient, ong }) {
  const today = new Date().toLocaleDateString("es-AR", { dateStyle: "long" });

  return [
    "CONSENTIMIENTO INFORMADO BILATERAL",
    "",
    `Paciente: ${patient.full_name || "—"}, DNI ${patient.dni_number || "—"}`,
    `ONG: ${ong?.name || "—"}`,
    `Fecha: ${today}`,
    "",
    "EL/LA PACIENTE DECLARA:",
    "1. Haber recibido información suficiente sobre el tratamiento con cannabis medicinal,",
    "   sus beneficios, riesgos y contraindicaciones.",
    "2. Que la indicación fue realizada por un/a médico/a habilitado/a.",
    "3. Que autoriza a la ONG a gestionar colectivamente su cupo de cultivo.",
    "4. Que autoriza al/la médico/a designado/a a realizar los trámites de alta,",
    "   renovación y seguimiento en el programa correspondiente.",
    "5. Que puede revocar este consentimiento en cualquier momento notificando a la ONG.",
    "",
    "LA ONG SE COMPROMETE:",
    "1. A producir cannabis medicinal de calidad, bajo condiciones controladas.",
    "2. A entregar el producto según la indicación médica y el plan acordado.",
    "3. A mantener registros de producción, stock y entrega.",
    "4. A respetar la confidencialidad de los datos del paciente.",
    "",
    "EL/LA MÉDICO/A DESIGNADO/A GARANTIZA:",
    "1. La indicación médica fundada en patología y evidencia científica.",
    "2. El seguimiento clínico del tratamiento.",
    "3. La gestión del alta y la firma de la documentación requerida.",
    "",
    `El presente consentimiento es válido hasta su revocación por cualquiera de las partes.`,
    "",
    `Mendoza, ${today}`,
  ].join("\n");
}

// ── Firma de documento por el paciente ────────────────────────────────────────

export async function signPatientDocument({ contractType, patient, ong, privateKeyJwk }) {
  let document_text = "";
  if (contractType === "formulario_incorporacion") {
    document_text = buildFormularioText({ patient, ong });
  } else if (contractType === "cesion_derechos") {
    document_text = buildCesionText({ patient, ong });
  } else if (contractType === "consentimiento_bilateral") {
    document_text = buildConsentimientoBilateralText({ patient, ong });
  } else {
    document_text = buildContractText({ contractType, party: patient, ong });
  }

  const document_hash = await computeTextHash(document_text);
  const privateKey = await importPrivateKey(privateKeyJwk);
  const signature = await signHash(privateKey, document_hash);

  let server_signature = null, solana_tx_id = null;
  try {
    const resp = await fetch(SIGNER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_hash,
        doctor_signature: signature,
        doctor_id: patient.id,
        public_key: patient.public_key,
        contract_type: contractType,
      }),
    });
    if (resp.ok) {
      const d = await resp.json();
      server_signature = d.server_signature || null;
      solana_tx_id = d.solana_tx_id || null;
    }
  } catch {}

  return {
    patient_id: patient.id,
    party_name: patient.full_name,
    party_email: patient.email,
    ong_id: ong.id,
    ong_name: ong.name,
    type: contractType,
    document_text,
    document_hash,
    signature,
    signer_public_key: patient.public_key,
    server_signature,
    solana_tx_id,
    signed_at: new Date().toISOString(),
    status: contractType === "consentimiento_bilateral" ? "pending_countersign" : "signed",
  };
}

// ── Contrafirma del médico (consentimiento bilateral) ─────────────────────────

export async function countersignDocument({ contract, doctor, privateKeyJwk }) {
  const privateKey = await importPrivateKey(privateKeyJwk);
  const countersignature = await signHash(privateKey, contract.document_hash);

  return {
    countersignature,
    countersigned_at: new Date().toISOString(),
    doctor_id: doctor.id,
    doctor_public_key: doctor.public_key,
    status: "signed",
  };
}