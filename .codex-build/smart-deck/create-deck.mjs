import pptxgen from "pptxgenjs";
import fs from "node:fs/promises";
import JSZip from "jszip";

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "Simon Calarn";
pptx.subject = "Application de la méthode SMART à un projet personnel de formation";
pptx.title = "Objectif SMART — Computer Vision et World Models";
pptx.company = "";
pptx.lang = "fr-FR";
pptx.theme = {
  headFontFace: "Helvetica Neue",
  bodyFontFace: "Helvetica Neue",
  lang: "fr-FR",
};
const C = {
  ink: "232427",
  dark: "1B1C1F",
  dark2: "2C2D31",
  mid: "55575D",
  muted: "8A8D93",
  line: "C9CBCF",
  paper: "FAFAF8",
  white: "FFFFFF",
  sky: "D6ECFF",
  sky2: "BFE0FF",
  skyDeep: "0B6BBD",
  sun: "FFEC88",
  sunPaper: "FFF9DC",
  sunInk: "6B5A00",
};

const F = "Helvetica Neue";
const W = 13.333;
const H = 7.5;

function addText(slide, text, x, y, w, h, options = {}) {
  slide.addText(text, {
    x, y, w, h,
    fontFace: F,
    fontSize: 18,
    color: C.ink,
    margin: 0,
    breakLine: false,
    valign: "mid",
    fit: "shrink",
    ...options,
  });
}

function addLine(slide, x, y, w, color = C.ink, width = 1) {
  slide.addShape(pptx.ShapeType.line, { x, y, w, h: 0, line: { color, width } });
}

function addRect(slide, x, y, w, h, fill, line = fill, radius = 0) {
  const shape = radius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect;
  slide.addShape(shape, {
    x, y, w, h,
    rectRadius: radius,
    fill: { color: fill },
    line: { color: line, transparency: line === fill ? 100 : 0, width: 1 },
    radius,
  });
}

function addTopLabel(slide, label, page, dark = false) {
  addRect(slide, 0.62, 0.48, 0.12, 0.12, dark ? C.sun : C.ink);
  addText(slide, label, 0.84, 0.39, 4.6, 0.3, {
    fontSize: 11.5,
    bold: true,
    color: dark ? C.white : C.ink,
    charSpacing: 0.2,
  });
  addText(slide, `${String(page).padStart(2, "0")} / 05`, 11.85, 0.39, 0.86, 0.3, {
    fontSize: 10,
    color: dark ? "A6A9AF" : C.muted,
    align: "right",
  });
}

function addTitle(slide, title, y = 0.92, color = C.ink, size = 36) {
  addText(slide, title, 0.62, y, 11.9, 0.64, {
    fontSize: size,
    bold: true,
    color,
    breakLine: false,
    charSpacing: -1.2,
  });
}

function addSourceNotes(slide, extra = "") {
  slide.addNotes(`Source pour la définition de SMART : https://www.manager-go.com/vente/methode-smart.htm${extra ? `\n${extra}` : ""}`);
}

// 1 — Couverture
{
  const s = pptx.addSlide();
  s.background = { color: C.sky };
  addTopLabel(s, "PRÉPARATION AU STAGE", 1, false);

  addText(s, "Objectif", 0.62, 1.18, 7.7, 0.88, {
    fontSize: 64,
    bold: true,
    color: C.ink,
    charSpacing: -2.7,
  });
  addText(s, "SMART", 0.62, 1.96, 7.7, 1.05, {
    fontSize: 78,
    bold: true,
    color: C.ink,
    charSpacing: -3.2,
  });

  addRect(s, 8.62, 1.18, 4.1, 3.22, C.paper, C.ink, 0.04);
  addText(s, "Construire mon cours personnel", 8.98, 1.5, 3.38, 0.92, {
    fontSize: 25,
    bold: true,
    color: C.ink,
    charSpacing: -0.6,
    valign: "top",
  });
  addLine(s, 8.98, 2.64, 3.38, C.ink, 1);
  addText(s, "Computer Vision\nWorld Models", 8.98, 2.82, 3.38, 0.98, {
    fontSize: 22,
    color: C.ink,
    bold: false,
    breakLine: true,
    valign: "top",
  });

  addRect(s, 0, 5.12, W, 2.38, C.dark);
  addText(s, "Centraliser mes ressources, pratiquer et suivre mes acquis pour arriver en stage avec une base solide.", 0.62, 5.58, 10.9, 0.84, {
    fontSize: 25,
    color: C.white,
    bold: false,
    charSpacing: -0.45,
    valign: "top",
  });
  addText(s, "Un projet personnel de formation", 0.62, 6.7, 4.4, 0.28, {
    fontSize: 11.5,
    color: "C9CBD0",
    bold: true,
  });
  addSourceNotes(s);
}

// 2 — Le besoin de départ
{
  const s = pptx.addSlide();
  s.background = { color: C.paper };
  addTopLabel(s, "LE POINT DE DÉPART", 2);
  addTitle(s, "Un apprentissage trop dispersé");

  addText(s, "Je voulais rassembler dans un même espace les contenus nécessaires pour comprendre la vision par ordinateur, puis aller jusqu’aux World Models.", 0.62, 1.72, 6.25, 1.32, {
    fontSize: 25,
    color: C.ink,
    valign: "top",
    charSpacing: -0.4,
    breakLine: true,
  });

  addRect(s, 7.45, 1.58, 5.25, 1.26, C.sky, C.sky);
  addText(s, "CV", 7.78, 1.7, 1.28, 0.7, { fontSize: 48, bold: true, charSpacing: -1.8 });
  addText(s, "pixels · convolution · détection\nTransformers visuels · 3D", 9.18, 1.73, 3.04, 0.72, {
    fontSize: 17,
    color: C.mid,
    breakLine: true,
    valign: "top",
  });

  addRect(s, 7.45, 3.02, 5.25, 1.26, C.sun, C.sun);
  addText(s, "WM", 7.78, 3.14, 1.5, 0.7, { fontSize: 46, bold: true, charSpacing: -1.8 });
  addText(s, "dynamique · planification\nprédiction · action", 9.18, 3.17, 3.04, 0.72, {
    fontSize: 17,
    color: C.mid,
    breakLine: true,
    valign: "top",
  });

  addLine(s, 0.62, 3.5, 6.25, C.line, 1);
  addText(s, "Le support créé centralise", 0.62, 3.7, 3.6, 0.38, {
    fontSize: 13,
    bold: true,
    color: C.mid,
  });

  const items = [
    ["01", "Cours et notions"],
    ["02", "Notebooks exécutables"],
    ["03", "Articles et vidéos"],
    ["04", "Schémas et révisions"],
  ];
  items.forEach(([n, label], i) => {
    const y = 4.18 + i * 0.56;
    addText(s, n, 0.62, y, 0.42, 0.26, { fontSize: 11, bold: true, color: C.skyDeep });
    addText(s, label, 1.18, y - 0.02, 4.7, 0.32, { fontSize: 18, bold: true });
    if (i < items.length - 1) addLine(s, 1.18, y + 0.4, 5.68, C.line, 0.7);
  });

  addRect(s, 7.45, 4.78, 5.25, 1.48, C.dark, C.dark);
  addText(s, "Finalité", 7.8, 5.02, 1.25, 0.3, { fontSize: 12, bold: true, color: C.sun });
  addText(s, "Préparer mon stage avec des bases théoriques et pratiques.", 7.8, 5.4, 4.42, 0.62, {
    fontSize: 23,
    color: C.white,
    bold: true,
    charSpacing: -0.45,
  });
  addSourceNotes(s);
}

// 3 — Les cinq critères
{
  const s = pptx.addSlide();
  s.background = { color: C.sky };
  addTopLabel(s, "LA MÉTHODE", 3);
  addTitle(s, "SMART appliqué au projet");

  const rows = [
    ["S", "Spécifique", "Un cours personnel consacré à la Computer Vision et aux World Models."],
    ["M", "Mesurable", "Des exercices, des checks, des restitutions et un suivi de maîtrise."],
    ["A", "Atteignable", "De petits modèles et jeux de données adaptés à mon ordinateur."],
    ["R", "Réaliste et pertinent", "Des compétences directement utiles pour mon stage."],
    ["T", "Temporel", "Une première base construite sur 30 jours, puis consolidée avant le stage."],
  ];

  rows.forEach(([letter, label, desc], i) => {
    const y = 1.72 + i * 1.02;
    addText(s, letter, 0.62, y - 0.04, 0.7, 0.72, {
      fontSize: 42,
      bold: true,
      color: i === 4 ? C.sunInk : C.ink,
      charSpacing: -1.3,
    });
    addText(s, label, 1.5, y + 0.01, 2.7, 0.44, {
      fontSize: 18,
      bold: true,
      color: C.ink,
    });
    addText(s, desc, 4.25, y, 8.0, 0.56, {
      fontSize: 18,
      color: C.ink,
      valign: "top",
    });
    if (i < rows.length - 1) addLine(s, 1.5, y + 0.77, 10.72, "89B4D6", 0.8);
  });

  addRect(s, 9.34, 6.72, 3.38, 0.38, C.sun, C.sun);
  addText(s, "De l’intention à un objectif vérifiable", 9.54, 6.76, 2.96, 0.22, {
    fontSize: 11,
    bold: true,
    color: C.ink,
    align: "center",
  });
  addSourceNotes(s, "La page présente les cinq critères : Spécifique, Mesurable, Atteignable, Relevant et Temporellement défini.");
}

// 4 — Mesure de la progression
{
  const s = pptx.addSlide();
  s.background = { color: C.dark };
  addTopLabel(s, "LES PREUVES D’APPRENTISSAGE", 4, true);
  addTitle(s, "Une progression que je peux vérifier", 0.92, C.white, 36);
  addText(s, "La maîtrise se prouve par le code, les checks et la restitution.", 0.62, 1.57, 9.9, 0.48, {
    fontSize: 20,
    color: "C9CBD0",
  });

  const steps = [
    ["01", "Comprendre", "Cours, schéma et prédiction"],
    ["02", "Coder", "Notebook exécuté localement"],
    ["03", "Vérifier", "Test de comportement"],
    ["04", "Expliquer", "Restitution sans aide"],
    ["05", "Transférer", "Nouvel exercice ou cas pratique"],
  ];

  addLine(s, 1.05, 3.12, 11.18, "5C5F66", 1.3);
  steps.forEach(([n, title, desc], i) => {
    const x = 0.62 + i * 2.5;
    s.addShape(pptx.ShapeType.ellipse, {
      x: x + 0.42, y: 2.78, w: 0.66, h: 0.66,
      fill: { color: i === 4 ? C.sun : C.sky },
      line: { color: i === 4 ? C.sun : C.sky, transparency: 100 },
    });
    addText(s, n, x + 0.42, 2.88, 0.66, 0.28, {
      fontSize: 11,
      bold: true,
      color: C.ink,
      align: "center",
    });
    addText(s, title, x, 3.72, 1.78, 0.4, {
      fontSize: 19,
      bold: true,
      color: C.white,
      align: "center",
    });
    addText(s, desc, x, 4.24, 1.78, 0.74, {
      fontSize: 14.5,
      color: "A6A9AF",
      align: "center",
      valign: "top",
      breakLine: true,
    });
  });

  addRect(s, 0.62, 5.65, 12.08, 1.12, C.dark2, C.dark2);
  addText(s, "Indicateurs suivis", 0.94, 5.86, 1.55, 0.3, { fontSize: 12, bold: true, color: C.sun });
  addText(s, "exercices validés", 2.78, 5.82, 2.2, 0.42, { fontSize: 18, bold: true, color: C.white });
  addText(s, "notions à revoir", 5.18, 5.82, 2.05, 0.42, { fontSize: 18, bold: true, color: C.white });
  addText(s, "révisions réussies", 7.48, 5.82, 2.15, 0.42, { fontSize: 18, bold: true, color: C.white });
  addText(s, "capacité à réutiliser", 9.9, 5.82, 2.42, 0.42, { fontSize: 18, bold: true, color: C.white });
  addSourceNotes(s);
}

// 5 — Formulation finale
{
  const s = pptx.addSlide();
  s.background = { color: C.paper };
  addTopLabel(s, "OBJECTIF FINAL", 5);
  addTitle(s, "L’objectif formulé");

  addRect(s, 0.62, 1.62, 12.08, 3.18, C.sky, C.sky);
  addText(s, "« En 30 jours, construire et utiliser un parcours personnel en Computer Vision et World Models, valider les notions clés avec des notebooks et des restitutions, afin d’arriver en stage avec une base théorique et pratique solide. »", 1.03, 2.02, 11.23, 2.28, {
    fontSize: 28,
    bold: true,
    color: C.ink,
    charSpacing: -0.65,
    breakLine: true,
    valign: "mid",
    align: "left",
  });

  addText(s, "RÉSULTAT ATTENDU", 0.62, 5.22, 2.25, 0.3, {
    fontSize: 12,
    bold: true,
    color: C.mid,
  });
  addLine(s, 0.62, 5.64, 12.08, C.ink, 1);

  const outcomes = [
    ["Dériver", "retrouver les mécanismes essentiels"],
    ["Coder", "les tester sur de petits cas"],
    ["Expliquer", "restituer sans aide"],
    ["Transférer", "réutiliser dans un nouveau contexte"],
  ];
  outcomes.forEach(([t, d], i) => {
    const x = 0.62 + i * 3.02;
    addText(s, t, x, 5.92, 2.66, 0.42, { fontSize: 21, bold: true, color: C.ink });
    addText(s, d, x, 6.37, 2.68, 0.58, { fontSize: 14.5, color: C.mid, valign: "top" });
  });

  addRect(s, 11.64, 5.16, 1.06, 0.36, C.sun, C.sun);
  addText(s, "STAGE", 11.64, 5.21, 1.06, 0.2, { fontSize: 11, bold: true, align: "center" });
  addSourceNotes(s);
}

const finalPath = "/Users/simon.calarn/Desktop/PROJETS/CoursPerso/output/objectif-smart-cv-world-models.pptx";
await pptx.writeFile({ fileName: finalPath, compression: true });

// PptxGenJS 4.0.1 lists one slide-master content type per slide while the
// package contains a single shared master. Remove those stale declarations so
// strict OOXML validators do not flag missing parts.
const zip = await JSZip.loadAsync(await fs.readFile(finalPath));
const contentTypes = await zip.file("[Content_Types].xml").async("string");
zip.file(
  "[Content_Types].xml",
  contentTypes.replace(/<Override PartName="\/ppt\/slideMasters\/slideMaster[2-9][0-9]*\.xml"[^>]*\/>/g, ""),
);
await fs.writeFile(finalPath, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));

