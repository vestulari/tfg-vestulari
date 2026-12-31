// El que comparteixen els PDF que es generen al navegador (la fitxa tècnica d'una peça i la d'una actuació):
// els colors i les mides de la pàgina, passar imatges a JPG, la capçalera amb l'entitat i el peu de pàgina.

import type { jsPDF } from "jspdf";

export type Imatge = { dataUrl: string; amplada: number; alcada: number };

// Colors de l'app (els de la capçalera), en RGB
export const BLAU: [number, number, number] = [11, 75, 176];
export const GROC: [number, number, number] = [249, 217, 73];
export const GRIS: [number, number, number] = [85, 89, 95];

// Mides d'un A4 vertical, en mil·límetres
export const AMPLADA = 210;
export const ALCADA = 297;
export const MARGE = 15;

// Passa una imatge (WebP, PNG o JPG) a JPG amb fons blanc, que és el que jsPDF posa millor al PDF.
// Retorna null si no es pot llegir.
async function aJpg(fitxer: Blob, costatMax = 1600): Promise<Imatge | null> {
  try {
    const bitmap = await createImageBitmap(fitxer);
    const escala = Math.min(1, costatMax / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * escala));
    canvas.height = Math.max(1, Math.round(bitmap.height * escala));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.9), amplada: canvas.width, alcada: canvas.height };
  } catch {
    return null;
  }
}

// Baixa una imatge a través de l'API i la passa a JPG. Si falla, el PDF es fa igualment sense imatge.
export async function imatge(baixa: () => Promise<Blob>, costatMax?: number): Promise<Imatge | null> {
  try {
    return await aJpg(await baixa(), costatMax);
  } catch {
    return null;
  }
}

// Mida d'una imatge perquè càpiga dins d'un requadre sense deformar-se
export function encaixa(img: Imatge, maxAmplada: number, maxAlcada: number) {
  const escala = Math.min(maxAmplada / img.amplada, maxAlcada / img.alcada);
  return { w: img.amplada * escala, h: img.alcada * escala };
}

// Treu d'un nom de fitxer els caràcters que no hi poden anar
export const netejaNomFitxer = (nom: string) => nom.replace(/[\\/:*?"<>|]/g, "").trim();

// La franja blava de dalt de la primera pàgina: la imatge i el nom de l'entitat, i a la dreta què és el document
export function capcalera(doc: jsPDF, entitat: { nom: string }, logo: Imatge | null, etiqueta: string) {
  doc.setFillColor(...BLAU);
  doc.rect(0, 0, AMPLADA, 30, "F");
  let xNom = MARGE;
  if (logo) {
    const { w, h } = encaixa(logo, 20, 20);
    doc.setFillColor(255, 255, 255);
    doc.circle(MARGE + 11, 15, 12, "F");
    doc.addImage(logo.dataUrl, "JPEG", MARGE + 11 - w / 2, 15 - h / 2, w, h);
    xNom = MARGE + 28;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...GROC);
  doc.text(doc.splitTextToSize(entitat.nom, AMPLADA - xNom - 55)[0], xNom, 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(etiqueta, AMPLADA - MARGE, 17, { align: "right" });
}

// El peu de totes les pàgines: el text (amb la data d'avui) i el número de pàgina
export function peuDePagina(doc: jsPDF, text: string) {
  const avui = new Date().toLocaleDateString("ca-ES");
  const pagines = doc.getNumberOfPages();
  for (let i = 1; i <= pagines; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(`${text} · Generada el ${avui} amb Vestulari`, MARGE, ALCADA - 8);
    doc.text(`${i}/${pagines}`, AMPLADA - MARGE, ALCADA - 8, { align: "right" });
  }
}
