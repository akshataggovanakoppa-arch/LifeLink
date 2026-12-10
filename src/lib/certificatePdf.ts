import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { PUBLIC_WEB_ORIGIN } from "./api";
import { DonationHistoryRecord, canGenerateCertificate } from "./donationHistory";

async function loadAssetAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Asset load failed"));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadCertificatePdf(record: DonationHistoryRecord): Promise<void> {
  if (!canGenerateCertificate(record)) {
    throw new Error("Certificates can only be generated for verified, completed donations.");
  }

  // A4 Landscape (297mm x 210mm)
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const W = 297;
  const H = 210;

  // Archival ivory paper sheet
  doc.setFillColor(252, 251, 248);
  doc.rect(0, 0, W, H, "F");

  // Outer burgundy frame & inner champagne-gold hairline frame
  doc.setDrawColor(142, 16, 24);
  doc.setLineWidth(0.9);
  doc.rect(10, 10, W - 20, H - 20);

  doc.setDrawColor(181, 148, 73);
  doc.setLineWidth(0.35);
  doc.rect(13, 13, W - 26, H - 26);

  // Corner L-brackets
  doc.setDrawColor(142, 16, 24);
  doc.setLineWidth(0.8);
  const c = 5;
  doc.line(13, 13, 13 + c, 13);
  doc.line(13, 13, 13, 13 + c);
  doc.line(W - 13, 13, W - 13 - c, 13);
  doc.line(W - 13, 13, W - 13, 13 + c);
  doc.line(13, H - 13, 13 + c, H - 13);
  doc.line(13, H - 13, 13, H - 13 - c);
  doc.line(W - 13, H - 13, W - 13 - c, H - 13);
  doc.line(W - 13, H - 13, W - 13, H - 13 - c);

  // Institutional Masthead
  doc.setFillColor(192, 22, 31);
  doc.circle(28, 27, 6.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("LL", 28, 28.3, { align: "center" });

  doc.setTextColor(26, 29, 33);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("LifeLink", 38, 26);
  doc.setTextColor(142, 16, 24);
  doc.setFontSize(7.5);
  doc.text("BLOOD CONNECT  ·  VOLUNTARY DONOR REGISTRY", 38, 31.2);

  // Top-right metadata
  doc.setTextColor(87, 96, 106);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(26, 29, 33);
  doc.text(`Certificate No: ${record.certificateId}`, W - 21, 23, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(87, 96, 106);
  doc.text(`Verification ID: ${record.certificateVerificationId}`, W - 21, 28, { align: "right" });
  doc.text(`Record Ref: ${record.id}`, W - 21, 33, { align: "right" });

  // Masthead hairline divider
  doc.setDrawColor(229, 222, 201);
  doc.setLineWidth(0.35);
  doc.line(21, 39, W - 21, 39);

  // Editorial Centerpiece
  doc.setTextColor(154, 123, 56);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text("OFFICIAL RECOGNITION OF VOLUNTARY BLOOD DONATION", W / 2, 51, { align: "center" });

  doc.setTextColor(142, 16, 24);
  doc.setFont("times", "bold");
  doc.setFontSize(31);
  doc.text("Certificate of Appreciation", W / 2, 63, { align: "center" });

  doc.setDrawColor(181, 148, 73);
  doc.setLineWidth(0.45);
  doc.line(W / 2 - 22, 68, W / 2 + 22, 68);

  doc.setTextColor(107, 114, 128);
  doc.setFont("times", "italic");
  doc.setFontSize(11.5);
  doc.text("This certificate is proudly presented to", W / 2, 78, { align: "center" });

  // Recipient Name
  doc.setTextColor(26, 29, 33);
  doc.setFont("times", "bold");
  doc.setFontSize(27);
  doc.text(record.donorName, W / 2, 91, { align: "center" });

  doc.setDrawColor(142, 16, 24);
  doc.setLineWidth(0.4);
  doc.line(W / 2 - 58, 95, W / 2 + 58, 95);

  doc.setTextColor(55, 65, 81);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.2);
  doc.text("Thank you for your valuable contribution. Your kindness helps save lives.", W / 2, 105, { align: "center" });

  // Architectural Hairline Ledger
  const ledgerTop = 114;
  const ledgerBottom = 140;
  doc.setDrawColor(229, 222, 201);
  doc.setLineWidth(0.4);
  doc.line(22, ledgerTop, W - 22, ledgerTop);
  doc.line(22, ledgerBottom, W - 22, ledgerBottom);

  const ledgerCols = [
    { label: "BLOOD GROUP", value: record.bloodGroup, x: 46, maxW: 38, accent: true },
    { label: "DONATION DATE", value: record.donationDate, x: 96, maxW: 48, accent: false },
    { label: "BLOOD BANK / HOSPITAL", value: record.bloodBankName, x: 168, maxW: 78, accent: false },
    { label: "CITY & DISTRICT", value: `${record.city}, ${record.district}`, x: 244, maxW: 54, accent: false },
  ];

  // Vertical hairline dividers between columns
  for (const divX of [71, 125, 212]) {
    doc.line(divX, ledgerTop + 3, divX, ledgerBottom - 3);
  }

  for (const col of ledgerCols) {
    doc.setTextColor(107, 114, 128);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(col.label, col.x, ledgerTop + 7.5, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(col.accent ? 13 : 9.8);
    if (col.accent) {
      doc.setTextColor(142, 16, 24);
    } else {
      doc.setTextColor(26, 29, 33);
    }
    const wrapped = doc.splitTextToSize(col.value, col.maxW);
    doc.text(wrapped, col.x, ledgerTop + 15.5, { align: "center", baseline: "middle" });
  }

  // Footer: QR Code (left) | Nano Banana Institutional Seal (center) | Authorized Signatory (right)
  try {
    const verifyUrl = `${PUBLIC_WEB_ORIGIN}/donation-history?verify=${encodeURIComponent(
      record.certificateVerificationId || record.certificateId || record.id
    )}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 160,
      margin: 1,
      color: { dark: "#1A1D21", light: "#FFFFFF" },
    });
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(229, 222, 201);
    doc.rect(22, 152, 25, 25, "FD");
    doc.addImage(qrDataUrl, "PNG", 23, 153, 23, 23);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(22, 101, 52);
    doc.text("Verified Completion", 51, 160);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(87, 96, 106);
    doc.text(`Verify ID: ${record.certificateVerificationId}`, 51, 165.5);
    if (record.verifiedAt) {
      doc.text(`Issued: ${new Date(record.verifiedAt).toLocaleDateString()}`, 51, 171);
    }
  } catch {
    /* ignore QR rendering issue in non-DOM envs */
  }

  // Institutional Guilloche Seal (center)
  const sealDataUrl =
    typeof window !== "undefined" ? await loadAssetAsDataUrl(`${window.location.origin}/images/lifelink-seal.jpg`) : null;
  if (sealDataUrl) {
    doc.addImage(sealDataUrl, "JPEG", W / 2 - 17, 146, 34, 34);
  }

  // Authorized Signatory (right)
  const sigCenterX = W - 56;
  doc.setTextColor(142, 16, 24);
  doc.setFont("times", "italic");
  doc.setFontSize(12);
  doc.text(record.verifiedBy || "Authorized Verification Officer", sigCenterX, 168, { align: "center" });

  doc.setDrawColor(142, 16, 24);
  doc.setLineWidth(0.35);
  doc.line(W - 90, 171, W - 22, 171);

  doc.setTextColor(26, 29, 33);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(record.verifiedBy || "Authorized Verification Officer", sigCenterX, 176.5, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(107, 114, 128);
  doc.text("Authorized Blood Bank Signatory", sigCenterX, 181.5, { align: "center" });

  // Bottom archival verification footer
  doc.setFontSize(7.5);
  doc.setTextColor(120, 125, 134);
  doc.text(
    `Verified Record ${record.id}  ·  Certificate Verification ID: ${record.certificateVerificationId}`,
    W / 2,
    191,
    { align: "center" }
  );

  const filename = `LifeLink-Certificate-${record.certificateId}.pdf`;
  if (Capacitor.isNativePlatform()) {
    const dataUri = doc.output("datauristring");
    const base64 = dataUri.split(",")[1] || "";
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: "LifeLink — Blood Donation Certificate",
      text: `Certificate of Appreciation (${record.certificateId}) for ${record.donorName}`,
      files: [written.uri],
      dialogTitle: "Save or Share Certificate PDF",
    });
    return;
  }

  doc.save(filename);
}
