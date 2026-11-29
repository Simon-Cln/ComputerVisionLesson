import { expect, test, type Page } from "@playwright/test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Parcours réel du module 1 : pari (facultatif) → cours → visualisation → notebook (exécution réelle) → check → maîtrise
// → tuteur → mode Studio.
// Pour obtenir un check vert SANS écrire la solution de Simon, la cellule utilise la Value de test
// qui délègue tout à torch.autograd (kernel/tests/torch_value.py).
const KERNEL_TESTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../kernel/tests");

async function fillGate(page: Page, id: string) {
  await page.locator(`#ans-${id}`).fill("Prédiction de test E2E, volontairement générique.");
}

async function setCode(page: Page, cellId: string, code: string) {
  const ed = page.locator(`#cell-${cellId} .cm-content`);
  await ed.click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
  await page.keyboard.press("Delete");
  await ed.fill(code);
}

test("parcours module 1 de bout en bout", async ({ page }) => {
  // 1. Cours : un pari facultatif avant la suite (on peut aussi « Voir directement »)
  await page.goto("/parcours/m01-backprop/s2");
  await expect(page.getByText("La suite apparaît dès que tu as parié")).toBeVisible();
  await page.getByRole("textbox", { name: "Ta prédiction" }).fill("L = -8 ; dL/da = b·f = 6 en remontant le graphe.");
  await page.getByRole("button", { name: "Figer mon pari" }).click();
  await expect(page.getByText(/figée le/)).toBeVisible();
  await expect(page.locator(".dock-speech")).toContainText("computational-graph : non vu → vu");

  // 2. Visualisation exacte : backward pas à pas jusqu'à la vérification numérique
  const next = page.getByRole("button", { name: "Pas suivant" });
  for (let i = 0; i < 4; i++) await next.click();
  await expect(page.getByText("∂L/∂a : 6 vs 6.000 ✓")).toBeVisible();

  // 1 bis. « Voir directement » : la suite s'affiche sans pari, et c'est tracé honnêtement
  await page.goto("/parcours/m01-backprop/s3");
  await page.getByRole("button", { name: "Voir directement" }).click();
  await expect(page.getByText("lu sans prédiction")).toBeVisible();

  // 3. Notebook : plus de blocage par la prédiction, exécution réelle
  await page.goto("/notebooks/nb-01-micrograd");
  await page.getByRole("button", { name: "Exécuter la cellule setup" }).click();
  await expect(page.locator("#cell-setup .nb-out")).toContainText("prêt", { timeout: 60_000 });

  await setCode(page, "c2-1", `import sys; sys.path.insert(0, ${JSON.stringify(KERNEL_TESTS)})\nfrom torch_value import TorchValue as Value`);
  await fillGate(page, "p0");
  await page.waitForTimeout(1200); // sauvegarde automatique
  await page.getByRole("button", { name: "Exécuter la cellule c2-1" }).click();
  await expect(page.locator("#cell-c2-1 .window-bar")).toContainText(/\[\d+\]/, { timeout: 30_000 });
  await page.getByRole("button", { name: "Exécuter la cellule k2" }).click();
  const k2 = page.locator("#cell-k2");
  await expect(k2).toContainText("✓ check_forward", { timeout: 30_000 });
  await expect(k2).toContainText("Progression : computational-graph : vu → aidé");

  // 4. Maîtrise : état, preuve et révisions programmées
  await page.goto("/progression");
  const row = page.getByRole("row", { name: /Graphe de calcul/ });
  await expect(row).toContainText("aidé");
  await expect(row).toContainText("tentative #");
  await expect(page.locator("main").getByText(/vu → aidé/).first()).toBeVisible();

  // 5. Tuteur hors ligne : explicite, et le reste fonctionne
  await page.locator("#chouette-in").click();
  await page.locator("#chouette-in").fill("je bloque");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/La chouette est hors ligne/)).toBeVisible();
  await page.keyboard.press("Escape");

  // 5 bis. Accueil : la règle du parcours (un trait par leçon) nomme la leçon et y mène
  await page.goto("/");
  const tick = page.locator(".ruler-tick").first();
  await expect(page.locator(".ruler-tick")).toHaveCount(146);
  await tick.focus();
  await expect(page.locator(".ruler-caption")).toContainText("C'est quoi un vecteur");
  await tick.press("Enter");
  await expect(page).toHaveURL(/\/lecons\/f0-1/);

  // 6. Mode Studio : une vidéo s'ouvre en plein écran et se referme avec Échap
  await page.goto("/bibliotheque");
  await page.getByRole("button", { name: /Ouvrir l'extrait en mode Studio/ }).first().click();
  await expect(page.locator(".video-card.is-studio")).toBeVisible();
  await expect(page.getByText("Avant de regarder").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".video-card.is-studio")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Vidéos et articles" })).toBeVisible();
  await expect(page.getByText("Cette page a rencontré une erreur")).toHaveCount(0);
});
