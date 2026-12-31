import { jsPDF } from "jspdf";
import QRCode from "qrcode";

// Credencial de pertenencia a Gran Espíritu (PDF autocontenido, visible offline).
// kind: 'paciente' | 'medico'
export function credentialQrText({ kind, person }) {
  return `GRANESPIRITU|${kind}|${person.affiliate_number || person.id}`;
}

export async function generateCredentialPdf({ kind, person }) {
  const W = 360, H = 560;
  const doc = new jsPDF({ unit: "pt", format: [W, H] });
  const cx = W / 2;

  doc.setFillColor(8, 37, 24); // #082518
  doc.rect(0, 0, W, H, "F");

  let y = 58;
  doc.setTextColor(201, 162, 39);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("GRAN ESPÍRITU", cx, y, { align: "center" });
  y += 18;
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Asociación Civil · Credencial de pertenencia", cx, y, { align: "center" });

  // Panel de datos
  y += 24;
  const panelH = 160;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(28, y, W - 56, panelH, 10, 10, "F");
  let ty = y + 28;
  const row = (label, value) => {
    doc.setTextColor(150, 150, 150); doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    doc.text(String(label).toUpperCase(), 46, ty);
    doc.setTextColor(30, 30, 30); doc.setFont("helvetica", "bold"); doc.setFontSize(12);
    doc.text(String(value || "—"), 46, ty + 14);
    ty += 38;
  };
  if (kind === "paciente") {
    row("Nombre", person.full_name);
    row("N° Afiliado", person.affiliate_number);
    const prog =
      person.programa === "mendocann" ? `REPRO-MENDOZA ${person.mendocann_number || ""}`.trim()
      : person.programa === "reprocann" ? `REPROCANN ${person.reprocann_number || ""}`.trim()
      : "Sin programa";
    row("Programa", prog);
  } else {
    row("Nombre", `Dr/a. ${person.full_name || ""}`.trim());
    row("Matrícula", person.matricula);
    row("Especialidad", `${person.specialty || "—"}${person.affiliate_number ? ` · ${person.affiliate_number}` : ""}`);
  }

  // QR
  const qrDataUrl = await QRCode.toDataURL(credentialQrText({ kind, person }), { margin: 1, width: 300 });
  const qrSize = 150;
  const qy = y + panelH + 26;
  doc.addImage(qrDataUrl, "PNG", cx - qrSize / 2, qy, qrSize, qrSize);
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(8);
  doc.text("Credencial válida offline · verificable por la ONG", cx, qy + qrSize + 22, { align: "center" });

  doc.save(`credencial_${person.affiliate_number || person.id}.pdf`);
}
