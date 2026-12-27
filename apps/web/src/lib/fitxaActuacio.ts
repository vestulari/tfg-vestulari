// Genera el PDF d'una actuació sencera, al navegador, i el descarrega. Cada escena (en l'ordre de l'espectacle)
// comença en una pàgina nova amb el dibuix de l'escenari (on és cadascú, amb un número i el nom, i el públic a
// baix). El número és el de l'ordre alfabètic i es repeteix a la llista, per si el nom no cap sencer al dibuix.
// Sense vestuari, a sota hi ha la llista de les persones de l'escena; amb vestuari, el figurí de cadascuna (les
// peces, amb foto, nom i codi, i la descripció). Les persones van per ordre alfabètic. Els comentaris no hi surten.

import {
  ESCENARI_MIDA,
  FITXA_ALT,
  FITXA_AMPLE,
  codiPeca,
  type ActuacioDetallDto,
  type PecaResumDto,
} from "@tfg-vestulari/shared";
import type { jsPDF } from "jspdf";
import { entitatApi } from "../adapters/api/EntitatApi";
import { vestuariApi } from "../adapters/api/VestuariApi";
import { dataCurta } from "./dates";
import { ALCADA, AMPLADA, BLAU, GRIS, MARGE, capcalera, encaixa, imatge, netejaNomFitxer, peuDePagina, type Imatge } from "./pdf";

type Dades = {
  entitat: { id: number; nom: string; imatgeUrl: string | null };
  actuacio: ActuacioDetallDto;
  ambVestuari: boolean;
};

// El dibuix de l'escenari ocupa tot l'ample i fa la meitat d'alt (com a l'app)
const ESCENARI_AMPLE = AMPLADA - 2 * MARGE;
const ESCENARI_ALT = ESCENARI_AMPLE / 2;
// La mida de la foto de cada peça al figurí
const FOTO = 14;
// El radi del cercle amb el número de cada persona (a l'escenari i a les llistes)
const RADI = 3.2;
// Les mides de lletra del nom a l'escenari: es prova la més gran i es va reduint fins que hi cap
const MIDES_NOM = [7, 6.5, 6, 5.5, 5];
// On s'acaba l'espai útil de la pàgina (a sota hi ha el peu)
const FI_PAGINA = ALCADA - 18;

// Ordena per nom, com es diu en català
const perNom = <T extends { nom: string }>(llista: T[]) => [...llista].sort((a, b) => a.nom.localeCompare(b.nom, "ca"));

// Nom del fitxer: el de l'actuació i la data, sense accents ni espais (i "-vestuari" si en porta)
export function nomFitxerActuacio(nom: string, data: string, ambVestuari: boolean): string {
  const net = netejaNomFitxer(nom)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${net ? `${net}-` : ""}${data}${ambVestuari ? "-vestuari" : ""}.pdf`;
}

// Un penjador (per a les peces sense foto), dins d'un requadre de costat c
// Dibuixa el cercle blau amb el número de la persona
function numero(doc: jsPDF, n: number, cx: number, cy: number) {
  doc.setFillColor(...BLAU);
  doc.circle(cx, cy, RADI, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(n > 9 ? 7 : 8);
  doc.setTextColor(255, 255, 255);
  doc.text(String(n), cx, cy + 1, { align: "center" });
}

// Parteix el nom en dues línies com a molt dins de l'ample, amb la lletra més gran que hi càpiga sense tallar cap
// paraula per la meitat. Amb la més petita, si cal, es tallen paraules; i si encara no hi cap, la segona línia
// acaba amb "…". Deixa posada la mida de lletra triada.
export function ajustaNom(doc: jsPDF, nom: string, ample: number): { mida: number; linies: string[] } {
  doc.setFont("helvetica", "normal");
  const paraules = nom.trim().split(/\s+/).join(" ");
  for (const mida of MIDES_NOM) {
    doc.setFontSize(mida);
    const linies: string[] = doc.splitTextToSize(paraules, ample);
    if (linies.length <= 2 && linies.join(" ") === paraules) return { mida, linies };
  }
  const mida = MIDES_NOM[MIDES_NOM.length - 1];
  const [primera, segona, ...altres]: string[] = doc.splitTextToSize(paraules, ample);
  // Aquí sempre hi ha com a mínim dues línies: si no, ja hauria cabut al bucle
  if (altres.length === 0) return { mida, linies: [primera, segona] };
  // A la segona línia hi va tot el que hi càpiga del que queda després de la primera
  let tros = paraules.slice(primera.length).trimStart();
  while (tros.length > 0 && doc.getTextWidth(`${tros}…`) > ample) tros = tros.slice(0, -1);
  return { mida, linies: [primera, `${tros.trimEnd()}…`] };
}

function penjador(doc: jsPDF, x: number, y: number, c: number) {
  doc.setDrawColor(123, 128, 136);
  doc.line(x + c / 2, y + c * 0.25, x + c / 2, y + c * 0.4);
  doc.line(x + c / 2, y + c * 0.4, x + c * 0.15, y + c * 0.7);
  doc.line(x + c / 2, y + c * 0.4, x + c * 0.85, y + c * 0.7);
  doc.line(x + c * 0.15, y + c * 0.7, x + c * 0.85, y + c * 0.7);
}

// Genera el PDF i el descarrega. Amb vestuari, abans es baixa l'inventari i les fotos de les peces que hi surten.
export async function descarregaActuacio({ entitat, actuacio, ambVestuari }: Dades): Promise<void> {
  const inventari: PecaResumDto[] = ambVestuari ? await vestuariApi.peces(entitat.id) : [];
  const perId = new Map(inventari.map((p) => [p.id, p]));
  const usades = [...new Set(actuacio.escenes.flatMap((e) => e.posicions.flatMap((p) => p.peces)))]
    .map((id) => perId.get(id))
    .filter((p): p is PecaResumDto => p !== undefined);

  const [{ jsPDF }, logo, ...fotos] = await Promise.all([
    import("jspdf"),
    entitat.imatgeUrl ? imatge(() => entitatApi.fitxerImatge(entitat.id), 400) : Promise.resolve(null),
    ...usades.map((p) =>
      p.imatgeUrl ? imatge(() => vestuariApi.fitxerImatgePeca(entitat.id, p.id), 300) : Promise.resolve(null)
    ),
  ]);
  const fotoDe = new Map<number, Imatge | null>(usades.map((p, i) => [p.id, fotos[i]]));

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: `${actuacio.espectacleNom} - ${actuacio.nom}`, creator: "Vestulari" });

  // ---------- Capçalera i títol: l'actuació ----------
  capcalera(doc, entitat, logo, ambVestuari ? "Actuació amb vestuari" : "Actuació");
  doc.setTextColor(17, 17, 17);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  const titol: string[] = doc.splitTextToSize(actuacio.nom, AMPLADA - 2 * MARGE);
  doc.text(titol, AMPLADA / 2, 46, { align: "center" });
  let y = 46 + (titol.length - 1) * 9 + 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...GRIS);
  doc.text(`${actuacio.espectacleNom}  ·  ${dataCurta(actuacio.data)}`, AMPLADA / 2, y, { align: "center" });
  y += 14;

  // Si no hi cap un bloc d'aquesta alçada, passa a la pàgina següent
  const espai = (alt: number) => {
    if (y + alt > FI_PAGINA) {
      doc.addPage();
      y = MARGE + 5;
    }
  };
  // Escriu un text llarg, línia a línia, passant de pàgina quan cal
  const paragraf = (text: string, x: number, mida = 10) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(mida);
    doc.setTextColor(17, 17, 17);
    for (const linia of doc.splitTextToSize(text, AMPLADA - MARGE - x) as string[]) {
      espai(5);
      doc.text(linia, x, y);
      y += 5;
    }
  };

  if (actuacio.escenes.length === 0) paragraf("Aquesta actuació encara no té cap escena.", MARGE, 11);

  actuacio.escenes.forEach((escena, i) => {
    // Cada escena comença en una pàgina nova (la primera, a sota del títol)
    if (i > 0) {
      doc.addPage();
      y = MARGE + 5;
    }
    const posicions = escena.posicions.filter((p) => actuacio.persones.some((q) => q.perfilId === p.perfilId));
    const nomDe = (perfilId: number) => actuacio.persones.find((q) => q.perfilId === perfilId)!.nom;
    // Per ordre alfabètic; el número de cadascú és la seva posició en aquesta llista
    const persones = perNom(posicions.map((p) => ({ ...p, nom: nomDe(p.perfilId) })));
    const numDe = new Map(persones.map((p, n) => [p.perfilId, n + 1]));

    // ---------- Títol de l'escena ----------
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(17, 17, 17);
    doc.text(doc.splitTextToSize(escena.nom, AMPLADA - 2 * MARGE)[0], MARGE, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...GRIS);
    doc.text(posicions.length === 1 ? "1 persona" : `${posicions.length} persones`, AMPLADA - MARGE, y, { align: "right" });
    y += 5;

    // ---------- L'escenari: cada persona al seu lloc, amb el número i el nom a sota ----------
    // Cada persona té un lloc de la quadrícula (com a l'app): el cercle va a dalt i el nom, a sota, sense sortir-ne
    doc.setFillColor(241, 245, 250);
    doc.roundedRect(MARGE, y, ESCENARI_AMPLE, ESCENARI_ALT, 5, 5, "F");
    const w = (ESCENARI_AMPLE * FITXA_AMPLE) / ESCENARI_MIDA;
    const h = (ESCENARI_ALT * FITXA_ALT) / ESCENARI_MIDA;
    for (const p of persones) {
      const cx = MARGE + (p.x / ESCENARI_MIDA) * ESCENARI_AMPLE;
      const cy = y + (p.y / ESCENARI_MIDA) * ESCENARI_ALT;
      numero(doc, numDe.get(p.perfilId)!, cx, cy - h / 2 + RADI + 1.5);
      const { mida, linies } = ajustaNom(doc, p.nom, w - 1);
      doc.setTextColor(17, 17, 17);
      linies.forEach((linia, l) => doc.text(linia, cx, cy + 1.5 + l * mida * 0.42, { align: "center" }));
    }
    if (posicions.length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(...GRIS);
      doc.text("Encara no hi ha ningú a l'escenari.", AMPLADA / 2, y + ESCENARI_ALT / 2, { align: "center" });
    }
    y += ESCENARI_ALT + 2;

    // ---------- El públic, a baix ----------
    doc.setFillColor(220, 230, 242);
    doc.roundedRect(MARGE, y, ESCENARI_AMPLE, 6, 3, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(61, 58, 54);
    doc.text("PÚBLIC", AMPLADA / 2, y + 4.2, { align: "center" });
    y += 14;

    if (persones.length === 0) return;

    if (!ambVestuari) {
      // ---------- Sense vestuari: la llista de persones ----------
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(17, 17, 17);
      doc.text("Persones a l'escena", MARGE, y);
      y += 7;
      for (const p of persones) {
        espai(8);
        numero(doc, numDe.get(p.perfilId)!, MARGE + RADI, y - 1.2);
        paragraf(p.nom, MARGE + 2 * RADI + 3, 11);
        y += 2;
      }
      return;
    }

    // ---------- Amb vestuari: el figurí de cadascú ----------
    for (const p of persones) {
      espai(12);
      numero(doc, numDe.get(p.perfilId)!, MARGE + RADI, y - 1.2);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(17, 17, 17);
      doc.text(p.nom, MARGE + 2 * RADI + 3, y);
      y += 7;

      const peces = p.peces.map((id) => perId.get(id)).filter((x): x is PecaResumDto => x !== undefined);
      if (peces.length === 0 && p.descripcio === "") {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(...GRIS);
        doc.text("Sense vestuari assignat", MARGE + 2, y);
        y += 9;
        continue;
      }

      for (const peca of peces) {
        espai(FOTO + 2);
        const foto = fotoDe.get(peca.id);
        doc.setDrawColor(210, 214, 220);
        doc.setFillColor(255, 255, 255);
        doc.rect(MARGE + 2, y, FOTO, FOTO, "FD");
        if (foto) {
          const mida = encaixa(foto, FOTO - 1, FOTO - 1);
          doc.addImage(foto.dataUrl, "JPEG", MARGE + 2 + (FOTO - mida.w) / 2, y + (FOTO - mida.h) / 2, mida.w, mida.h);
        } else {
          penjador(doc, MARGE + 2, y, FOTO);
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        doc.setTextColor(17, 17, 17);
        doc.text(doc.splitTextToSize(peca.nom, AMPLADA - 2 * MARGE - FOTO - 30)[0], MARGE + FOTO + 6, y + FOTO / 2 + 1);
        doc.setFontSize(9);
        doc.setTextColor(...GRIS);
        doc.text(codiPeca(peca.tipusId, peca.id), AMPLADA - MARGE, y + FOTO / 2 + 1, { align: "right" });
        y += FOTO + 2;
      }

      if (p.descripcio !== "") {
        y += 2;
        espai(10);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...GRIS);
        doc.text("Descripció", MARGE + 2, y);
        y += 5;
        paragraf(p.descripcio, MARGE + 2);
      }
      y += 5;
    }
  });

  // ---------- Peu de pàgina, a totes les pàgines ----------
  peuDePagina(doc, `${entitat.nom} · ${actuacio.nom}`);

  doc.save(nomFitxerActuacio(actuacio.nom, actuacio.data, ambVestuari));
}
