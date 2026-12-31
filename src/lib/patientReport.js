import { jsPDF } from "jspdf";

// Informe PDF de paciente (solo lo genera el médico). Texto autocontenido.
export async function generatePatientReport({
  patient, doctor, prescription, evoluciones = [], renovaciones = [], proximoControl, proximaRenovacion,
}) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const width = pageW - margin * 2;
  let y = margin;

  const line = (text, { size = 10, bold = false, gap = 14, color = [40, 40, 40] } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(String(text ?? ""), width);
    for (const l of lines) {
      if (y > pageH - margin) { doc.addPage(); y = margin; }
      doc.text(l, margin, y);
      y += gap;
    }
  };
  const heading = (t) => { y += 6; line(t, { size: 12, bold: true, color: [16, 90, 48] }); };
  const fmt = (d) => (d ? new Date(d).toLocaleDateString("es-AR", { dateStyle: "long" }) : "—");

  line("ASOCIACIÓN CIVIL GRAN ESPÍRITU", { size: 14, bold: true, color: [16, 90, 48] });
  line("Informe de paciente", { size: 10, color: [120, 120, 120], gap: 18 });

  heading("Datos del paciente");
  line(`Nombre: ${patient.full_name || "—"}`);
  line(`DNI: ${patient.dni_number || "—"}     N° afiliado: ${patient.affiliate_number || "—"}`);
  line(`Programa: ${patient.programa || "—"}     Estado: ${patient.status || "—"}`);
  line(`Teléfono: ${patient.phone || "—"}     Email: ${patient.email || "—"}`);
  line(`Médico de cabecera: Dr/a. ${doctor.full_name || "—"} (Mat. ${doctor.matricula || "—"})`);

  heading("Historia clínica");
  const pd = prescription?.prescription_data || {};
  if (patient.medical_condition) line(`Condición: ${patient.medical_condition}`);
  if (pd.historia_clinica) line(`Historia: ${pd.historia_clinica}`);
  if (pd.patologia) line(`Patología: ${pd.patologia}`);
  if (pd.justificacion) line(`Justificación: ${pd.justificacion}`);
  if (!patient.medical_condition && !pd.historia_clinica && !pd.patologia) {
    line("Sin datos de historia clínica.", { color: [120, 120, 120] });
  }

  heading("Tratamiento / receta");
  if (pd.descripcion_tratamiento || pd.dosis) {
    if (pd.descripcion_tratamiento) line(`Descripción: ${pd.descripcion_tratamiento}`);
    if (pd.dosis) line(`Dosis: ${pd.dosis}`);
    if (pd.concentracion_thc) line(`Concentración THC: ${pd.concentracion_thc}`);
    if (pd.ratio) line(`Ratio CBD:THC: ${pd.ratio}`);
    if (pd.duracion) line(`Duración: ${pd.duracion}`);
  } else {
    line("Sin receta cargada.", { color: [120, 120, 120] });
  }

  heading("Seguimiento");
  line(`Próxima renovación (cada 3 meses): ${fmt(proximaRenovacion)}`);
  line(`Próximo control anual: ${fmt(proximoControl)}`);
  line(`Renovaciones registradas: ${renovaciones.length}`);

  heading("Evolución");
  if (evoluciones.length === 0) {
    line("Sin evoluciones registradas.", { color: [120, 120, 120] });
  } else {
    for (const e of evoluciones) {
      line(new Date(e.created_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" }),
        { size: 9, bold: true, color: [100, 100, 100], gap: 12 });
      line(e.note || "", { gap: 14 });
    }
  }

  y += 8;
  line(`Generado el ${new Date().toLocaleString("es-AR")} — documento interno de Gran Espíritu.`,
    { size: 8, color: [150, 150, 150] });

  doc.save(`informe_${patient.affiliate_number || patient.id}.pdf`);
}
