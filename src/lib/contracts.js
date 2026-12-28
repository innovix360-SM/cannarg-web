// Contratos de vinculación (médico-ONG) y adhesión (paciente-ONG).
// El texto se genera en el cliente, se hashea con SHA-256 y se firma con ECDSA P-256.

import { computeTextHash, importPrivateKey, signHash } from "./reprocannCrypto";

const SIGNER_URL = "https://cannarg-sign.workers.dev/sign";

export const CONTRACT_TYPE_LABELS = {
  doctor_ong:                  "Vinculación médico-ONG",
  patient_ong:                 "Adhesión paciente-ONG",
  formulario_incorporacion:    "Formulario de Incorporación",
  cesion_derechos:             "Cesión de Derechos de Cultivo",
  consentimiento_bilateral:    "Consentimiento Informado Bilateral",
  declaracion_jurada_domicilio:"Declaración Jurada de Domicilio de Cultivo",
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
    type: contractType,
    patient_id: party.id,   // RLS: patient_id = auth.uid()
    party_name: party.full_name,
    party_email: party.email,
    ong_id: ong.id,
    ong_name: ong.name,
    document_text: contract_text,
    document_hash,
    signature,
    signer_public_key: publicKeyJwk,
    server_signature,
    solana_tx_id,
    signed_at: new Date().toISOString(),
    status: "signed",
  };
}

// ── Textos de documentos del paciente ─────────────────────────────────────────

export function buildFormularioText({ patient, ong }) {
  const today = new Date().toLocaleDateString("es-AR", { dateStyle: "long" });
  const domicilio = patient.domicilio_real || [patient.city, patient.province].filter(Boolean).join(", ") || "—";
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
  const domicilio = patient.domicilio_real || [patient.city, patient.province].filter(Boolean).join(", ") || "—";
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

export function buildConsentimientoBilateralText({ patient, ong, doctor = null }) {
  const domicilioPaciente = patient.domicilio_real || [patient.city, patient.province].filter(Boolean).join(", ") || "............";
  const hcNum = patient.affiliate_number || "............";

  const pacienteNombre  = patient.full_name   || "............";
  const pacienteDni     = patient.dni_number   || "............";
  const medicoNombre    = doctor?.full_name    || "............";
  const medicoDni       = doctor?.dni_number   || "............";
  const medicoMatricula = doctor?.matricula    || "............";
  const medicoDomicilio = doctor
    ? [doctor.city, doctor.province].filter(Boolean).join(", ") || "............"
    : "............";

  const patologiaTx     = doctor?.pathology_description  || "...............................................................................................................................";
  const tratamientoTx   = doctor?.treatment_description  || "..............................................................................................................................";
  const beneficiosTx    = doctor?.treatment_benefits     || "..............................................................................................................................";
  const denegacionTx    = doctor?.refusal_consequences   || "..............................................................................................................................";
  const riesgosTx       = doctor?.treatment_risks        || "..............................................................................................................................";

  return [
    "CONSENTIMIENTO INFORMADO BILATERAL",
    "",
    `Entre el Sr. / Sra. ${pacienteNombre}, DNI ${pacienteDni}, con domicilio real en ${domicilioPaciente}, Historia Clínica N° ${hcNum}, por sí /representada por ............, en adelante "EL PACIENTE", por una parte; y el Dr./Dra. ${medicoNombre}, DNI ${medicoDni}, Matrícula ${medicoMatricula}, con domicilio real en ${medicoDomicilio}, en adelante "PROFESIONAL", por el otro, convienen en celebrar el presente acuerdo de consentimiento informado de acuerdo a lo dispuesto por la Ley 26.529, y sus modificatorias, sujeto a las siguientes cláusulas:`,
    "",
    "PRIMERO: EL PROFESIONAL manifiesta que los datos declarados en el proceso de registración del paciente son cierto y reales.",
    "",
    "SEGUNDO: EL PROFESIONAL luego de la evaluación del paciente informa que éste padece:",
    "",
    patologiaTx,
    "",
    "(EL PROFESIONAL deberá consignar la naturaleza de la patología y su evolución)",
    "",
    "TERCERO: EL PROFESIONAL propone para el tratamiento de la patología detallada en el artículo primero realizar el siguiente tratamiento:",
    "",
    tratamientoTx,
    "",
    "(EL PROFESIONAL deberá consignar en qué consiste el procedimiento propuesto y cómo se llevará a cabo, detallando: dosis, concentración de THC, tipo y frecuencia de analítica requerida, ratio, dilución y dosificación.)",
    "",
    "Los beneficios razonables del tratamiento propuesto consisten en:",
    "",
    beneficiosTx,
    "",
    "(EL PROFESIONAL deberá consignar los beneficios que el tratamiento deberían traer, conforme la patología detallada)",
    "",
    "Las consecuencias de la denegación por parte del paciente son:",
    "",
    denegacionTx,
    "",
    "(EL PROFESIONAL deberá consignar qué consecuencias tendrá el paciente en caso de negarse a recibir el tratamiento propuesto)",
    "",
    "Los riesgos del tratamiento son:",
    "",
    riesgosTx,
    "",
    "(EL PROFESIONAL deberá consignar todos los riesgos, complicaciones y efectos adversos que pueda tener el paciente al recibir dicho tratamiento)",
    "",
    "CUARTO: EL PACIENTE declara haber tomado conocimiento y entendido todo lo consignado por el EL PROFESIONAL, médico tratante. Asimismo, declara haber tenido la oportunidad de realizar todas las preguntas que necesitó para tomar libremente la presente decisión.",
    "",
    "QUINTO: EL PROFESIONAL informó y EL PACIENTE aceptó y comprendió que el aceite de cannabis y sus derivados, para uso medicinal, resultantes de la práctica del cultivo no constituye un medicamento, sustancia y/o producto autorizado y aprobado por la Administración Nacional de Medicamentos, Alimentos y Tecnología (ANMAT), única autoridad regulatoria nacional con competencia para habilitar el registro.",
    "",
    "SEXTO: EL PROFESIONAL, en virtud de lo descripto en la cláusula anterior, es EL única responsable del tratamiento propuesto, desde la primera fase de su prescripción, hasta su seguimiento y culminación, conforme él mismo determine.",
    "",
    "SEPTIMO: EL PACIENTE y EL PROFESIONAL se comprometen a cumplir con los requerimientos establecidos por la autoridad de Aplicación de la Ley 27.350 y su Decreto Reglamentario 883/2020, como así también toda la normativa relacionada.",
    "",
    "Se firman 2 (dos) ejemplares del presente de un mismo tenor en ............ a los ............ días del mes de ............ del año ............",
    "",
    "Firma y Aclaración de EL PROFESIONAL",
    "",
    "Firma y Aclaración EL PACIENTE",
  ].join("\n");
}

export function buildDeclaracionJuradaText({ ong, domicilio, responsable }) {
  const today = new Date().toLocaleDateString("es-AR", { dateStyle: "long" });
  return [
    "DECLARACIÓN JURADA DE DOMICILIO DE CULTIVO",
    `ONG: ${ong?.name || "—"}`,
    `Fecha: ${today}`,
    "",
    `Yo, ${responsable?.full_name || "............"}, DNI ${responsable?.dni_number || "............"},`,
    `en mi carácter de ${responsable?.role || "Director/a Médico/a"} de la organización ${ong?.name || "—"},`,
    "DECLARO BAJO JURAMENTO que:",
    "",
    "1. El domicilio donde se realizará el cultivo colectivo autorizado es:",
    `   ${domicilio || "............"}`,
    "",
    "2. Dicho domicilio cuenta con las condiciones de seguridad, ventilación e higiene",
    "   adecuadas para el desarrollo del cultivo de cannabis medicinal.",
    "",
    "3. La organización ha notificado fehacientemente a la autoridad municipal/comunal",
    "   competente sobre la actividad de cultivo en dicho domicilio.",
    "",
    "4. El cultivo realizado en este domicilio está exclusivamente destinado al uso",
    "   medicinal de los pacientes inscriptos en el programa, conforme la Ley 27.350",
    "   y su Decreto Reglamentario 883/2020 y la Resolución 1780/2025.",
    "",
    "5. El número de plantas florecidas no excederá los límites establecidos por la",
    "   autoridad de aplicación (máximo 9 plantas florecidas por paciente representado).",
    "",
    "Se firma la presente en Mendoza, a los............días del mes de............del año............",
    "",
    "Firma y Aclaración",
    "Director/a Médico/a — Responsable de la Organización",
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
// prescription = { patologia, historia_clinica, tratamientos_previos, justificacion,
//   descripcion_tratamiento, dosis, concentracion_thc, ratio, frecuencia, duracion,
//   beneficios, consecuencias_denegacion, riesgos,
//   plantas_autorizadas, superficie_m2, domicilio_cultivo }

export async function countersignDocument({ contract, doctor, privateKeyJwk, prescription = {}, patient = null, ong = null }) {
  // Build the final filled-in document
  const treatmentLines = [
    prescription.descripcion_tratamiento,
    prescription.dosis              ? `Dosis: ${prescription.dosis}` : null,
    prescription.concentracion_thc  ? `Concentración THC: ${prescription.concentracion_thc}` : null,
    prescription.ratio              ? `Ratio CBD:THC: ${prescription.ratio}` : null,
    prescription.frecuencia         ? `Frecuencia de analítica: ${prescription.frecuencia}` : null,
    prescription.duracion           ? `Duración del tratamiento: ${prescription.duracion}` : null,
  ].filter(Boolean).join('\n');

  const doctorFull = {
    ...doctor,
    pathology_description:  prescription.patologia             || null,
    treatment_description:  treatmentLines                     || null,
    treatment_benefits:     prescription.beneficios            || null,
    refusal_consequences:   prescription.consecuencias_denegacion || null,
    treatment_risks:        prescription.riesgos               || null,
  };

  const finalText = buildConsentimientoBilateralText({
    patient: patient || { full_name: contract.party_name, dni_number: '' },
    ong:     ong     || { name: contract.ong_name },
    doctor:  doctorFull,
  });

  const finalHash = await computeTextHash(finalText);
  const privateKey = await importPrivateKey(privateKeyJwk);
  const countersignature = await signHash(privateKey, finalHash);

  let server_signature = null, solana_tx_id = null;
  try {
    const resp = await fetch(SIGNER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_hash: finalHash,
        doctor_signature: countersignature,
        doctor_id: doctor.id,
        public_key: doctor.public_key,
        contract_type: "consentimiento_bilateral",
      }),
    });
    if (resp.ok) {
      const d = await resp.json();
      server_signature = d.server_signature || null;
      solana_tx_id = d.solana_tx_id || null;
    }
  } catch {}

  return {
    countersignature,
    countersigned_at:    new Date().toISOString(),
    doctor_id:           doctor.id,
    doctor_public_key:   doctor.public_key,
    status:              "signed",
    final_document_text: finalText,
    final_document_hash: finalHash,
    prescription_data:   prescription,
    plantas_autorizadas: prescription.plantas_autorizadas ? Number(prescription.plantas_autorizadas) : null,
    superficie_m2:       prescription.superficie_m2 ? Number(prescription.superficie_m2) : null,
    domicilio_cultivo:   prescription.domicilio_cultivo || null,
    server_signature,
    solana_tx_id,
  };
}