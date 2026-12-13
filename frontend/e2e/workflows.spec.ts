import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { RequestDetail } from "../src/lib/types";

async function login(page: Page, email = "lucie.manager@example.com") {
  await page.goto("/login");
  await page.getByLabel("E-mail professionnel").fill(email);
  await page.getByLabel("Mot de passe").fill(process.env.DEMO_PASSWORD ?? "Demo-hub-2026");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("heading", { name: /^Bonjour/ })).toBeVisible();
  await expect(page.getByText(/^Démo — /)).toBeVisible();
}

function navigate(page: Page, name: string) {
  return page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name, exact: true }).click();
}

function testInvoice(number: string): Buffer {
  const date = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const lines = [
    "Fournisseur Demonstration B2B",
    `No de facture : ${number}`,
    `Date : ${date}`,
    "Client : Atelier Morel SARL",
    "Total HT : 100.00 EUR",
    "TVA 20 % : 20.00 EUR",
    "Total TTC : 117.00 EUR",
  ];
  const stream = `BT /F1 14 Tf 50 740 Td 22 TL ${lines.map((line) => `(${line}) Tj T*`).join(" ")} ET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = Buffer.byteLength(pdf);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  const xref = Buffer.byteLength(pdf);
  return Buffer.from(`${pdf}xref\n0 6\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}

async function createMissingDelivery(page: Page) {
  await navigate(page, "Demandes");
  await page.getByRole("link", { name: "Nouvelle demande" }).click();

  const title = `Colis non reçu · recette ${randomUUID().slice(0, 8)}`;
  await page.getByLabel("Client ou partenaire").selectOption({ label: "Atelier Morel SARL" });
  await page.getByLabel("Objet").fill(title);
  await page.getByLabel("Description").fill("Notre commande devait être livrée hier mais le colis n'est jamais arrivé chez nous.");
  await page.getByRole("button", { name: "Enregistrer la demande" }).click();

  const heading = page.getByRole("heading", { name: title });
  await expect(heading).toBeVisible();
  return heading;
}

test("enregistre, trie, affecte et clôture une demande", async ({ page }) => {
  await login(page);
  const heading = await createMissingDelivery(page);
  await expect(page.getByRole("heading", { name: "Proposition de tri" })).toBeVisible();
  await page.getByRole("button", { name: "Accepter", exact: true }).click();
  await expect(page.getByText("Acceptée", { exact: true })).toBeVisible();
  await page.getByLabel("Affectée à").selectOption({ label: "Sarah Support" });
  await page.getByRole("button", { name: "Prendre en charge" }).click();
  await page.getByRole("button", { name: "Marquer comme résolue" }).click();
  await expect(page.getByRole("button", { name: "Marquer comme résolue" })).toBeDisabled();
  await page.getByLabel("Ce qui a été fait pour résoudre la demande").fill("Le transporteur confirme la livraison au client.");
  await page.getByRole("button", { name: "Marquer comme résolue" }).click();
  await page.getByRole("button", { name: "Clôturer", exact: true }).click();
  await expect(heading.locator("..").getByText("Clôturée", { exact: true })).toBeVisible();
  await expect(page.getByText("Le transporteur confirme la livraison au client.", { exact: true }).first()).toBeVisible();
});

test("rejette le tri, classe manuellement puis reprend une demande en attente d’informations", async ({ page }) => {
  await login(page, "sarah.support@example.com");
  const heading = await createMissingDelivery(page);
  const status = heading.locator("..");
  const classification = page.getByRole("heading", { name: "Classement et affectation" }).locator("../../..");
  const history = page.getByRole("heading", { name: "Historique" }).locator("../../..");
  const responseDeadline = page.getByText("Prise en charge", { exact: true }).locator("..");
  const resolutionDeadline = page.getByText("Résolution", { exact: true }).locator("..");

  await page.getByRole("button", { name: "Rejeter et classer moi-même" }).click();
  await expect(page.getByText("Rejetée", { exact: true })).toBeVisible();
  await expect(status.getByText("À classer", { exact: true })).toBeVisible();
  await expect(classification.getByLabel("Catégorie", { exact: true })).toHaveValue("");
  await expect(responseDeadline.getByText("Après classement")).toBeVisible();
  await expect(resolutionDeadline.getByText("Après classement")).toBeVisible();

  await classification.getByLabel("Catégorie", { exact: true }).selectOption({ label: "Livraison et suivi" });
  await classification.getByLabel("Priorité", { exact: true }).selectOption({ label: "Critique" });
  await classification.getByLabel("Équipe", { exact: true }).selectOption({ label: "Support client" });
  await expect(status.getByText("Classée", { exact: true })).toBeVisible();
  await expect(responseDeadline.getByText("Après classement")).toHaveCount(0);
  await expect(resolutionDeadline.getByText("Après classement")).toHaveCount(0);

  const detailPath = `/api${new URL(page.url()).pathname}`;
  const detailResponse = await page.request.get(detailPath);
  expect(detailResponse.ok()).toBe(true);
  const classified: RequestDetail = await detailResponse.json();
  expect(classified.priority).toBe("CRITICAL");
  expect(classified.suggestion?.decision).toBe("REJECTED");
  expect(Date.parse(classified.due_response_at!) - Date.parse(classified.created_at)).toBe(60 * 60_000);
  expect(Date.parse(classified.due_resolution_at!) - Date.parse(classified.created_at)).toBe(8 * 60 * 60_000);

  await classification.getByLabel("Affectée à").selectOption({ label: "Sarah Support" });
  await page.getByRole("button", { name: "Prendre en charge" }).click();
  await expect(status.getByText("En cours", { exact: true })).toBeVisible();
  const started: RequestDetail = await (await page.request.get(detailPath)).json();
  expect(started.first_response_at).toBeTruthy();

  await page.getByRole("button", { name: "Demander des informations" }).click();
  await expect(page.getByRole("button", { name: "Demander des informations" })).toBeDisabled();
  const reason = "Le numéro de suivi est nécessaire pour interroger le transporteur.";
  await page.getByLabel("Informations à obtenir du client").fill(reason);
  await page.getByRole("button", { name: "Demander des informations" }).click();
  await expect(status.getByText("En attente d'infos", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Prendre en charge" }).click();
  await expect(status.getByText("En cours", { exact: true })).toBeVisible();
  const resumed: RequestDetail = await (await page.request.get(detailPath)).json();
  expect(resumed.first_response_at).toBe(started.first_response_at);
  expect(resumed.due_resolution_at).toBe(classified.due_resolution_at);

  await page.reload();
  await expect(history.getByText(/a traité la proposition.*rejetée/)).toBeVisible();
  await expect(history.getByText(/a modifié priorité.*Critique/)).toBeVisible();
  await expect(page.getByText(reason, { exact: true })).toBeVisible();
});

test("importe, corrige, valide et rattache une facture", async ({ page }) => {
  await login(page);
  await navigate(page, "Documents");
  await page.getByRole("button", { name: "Importer un PDF" }).click();
  const number = `E2E-${randomUUID().slice(0, 8).toUpperCase()}`;
  const uploaded = page.waitForResponse((response) => response.url().endsWith("/api/documents") && response.request().method() === "POST");
  await page.locator('input[type="file"]').setInputFiles({ name: `${number}.pdf`, mimeType: "application/pdf", buffer: testInvoice(number) });
  expect((await uploaded).status()).toBe(201);

  await expect(page.getByRole("heading", { name: "Champs extraits" })).toBeVisible();
  await expect(page.getByLabel(/Numéro de facture/)).toHaveValue(number);
  const validate = page.getByRole("button", { name: "Valider la facture" });
  await expect(validate).toBeDisabled();
  await expect(page.getByText("Total incohérent", { exact: true })).toBeVisible();
  const preview = await page.locator('iframe[title^="Aperçu de"]').getAttribute("src");
  expect(preview).toBeTruthy();
  const pdf = await page.request.get(preview!);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");

  await page.getByLabel(/Total TTC/).fill("120");
  await page.getByRole("button", { name: "Enregistrer les corrections" }).click();
  await expect(page.getByText("Aucune anomalie détectée.")).toBeVisible();
  await validate.click();
  await expect(page.getByText("Validé", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rattacher", exact: true }).click();
  const select = page.getByLabel("Choisir une demande");
  const option = select.locator("option").filter({ hasText: "SAP SD · Commande non reçue" });
  await expect(option).toBeAttached();
  await select.selectOption(await option.getAttribute("value") ?? "");
  await expect(page.getByText("SAP SD · Commande non reçue", { exact: true })).toBeVisible();
  await navigate(page, "Documents");
  await page.getByRole("textbox", { name: "Rechercher" }).fill(number);
  await page.getByRole("link", { name: `${number} · Fournisseur Demonstration B2B` }).click();
  await expect(page.getByRole("heading", { name: "Champs extraits" })).toBeVisible();
  await expect(page.getByText("SAP SD · Commande non reçue", { exact: true })).toBeVisible();
});

test("retrouve un flux SAP, vérifie les sources et retrouve les recherches dans Pilotage", async ({ page }) => {
  await login(page);
  await navigate(page, "Demandes");
  await page.getByRole("textbox", { name: "Rechercher" }).fill("SAP SD");
  await page.getByRole("link", { name: "SAP SD · Commande non reçue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Flux de vente SAP SD" })).toBeVisible();
  await expect(page.getByText("Commande 0000052001", { exact: true })).toBeVisible();
  await expect(page.getByText("En attente d’expédition · En retard")).toBeVisible();

  const teamId = await page.locator("#d-team").inputValue();
  const categoryId = await page.locator("#d-cat").inputValue();
  expect(teamId && categoryId).toBeTruthy();
  const dateFrom = "2000-01-01";
  const dateTo = "2099-12-31";
  const scope = new URLSearchParams({
    date_from: dateFrom,
    date_to: dateTo,
    team_id: teamId,
    category_id: categoryId,
  });
  const metrics = `/api/knowledge/stats?${scope}`;
  const baseline = await page.request.get(metrics);
  expect(baseline.ok()).toBeTruthy();
  const before = (await baseline.json()) as { total: number; answered: number; abstained: number };

  await page.getByRole("link", { name: "Interroger l’assistant" }).click();
  await page.getByRole("button", { name: "Quelle est la durée de la garantie standard ?", exact: true }).click();
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.getByText("Guide des demandes de garantie · page 1")).toBeVisible();
  await expect(page.getByText(/24 mois/)).toBeVisible();
  await page.getByLabel("Votre question").fill("Quel est le délai de remboursement international ?");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.getByText(/pas trouvé assez d’informations/)).toBeVisible();

  await navigate(page, "Pilotage");
  await page.getByLabel("Du", { exact: true }).fill(dateFrom);
  await page.getByLabel("Au", { exact: true }).fill(dateTo);
  await page.getByLabel("Équipe", { exact: true }).selectOption(teamId);
  await page.getByLabel("Catégorie", { exact: true }).selectOption(categoryId);
  await page.getByRole("button", { name: "Appliquer les filtres" }).click();
  await expect(page).toHaveURL(new RegExp(`/analytics\\?${scope}$`));
  await expect(page.getByRole("heading", { name: "Ventes SAP SD" })).toBeVisible();
  for (const [label, expected] of [
    ["Recherches", before.total + 2],
    ["Avec source", before.answered + 1],
    ["Sans source", before.abstained + 1],
  ] as const) {
    await expect(page.locator("dt").getByText(label, { exact: true }).locator("..").locator("dd")).toHaveText(String(expected));
  }
  await page.getByRole("link", { name: "Ouvrir le module Demandes" }).click();
  await expect(page).toHaveURL(new RegExp(`/requests\\?${scope}$`));
  await expect(page.getByRole("link", { name: "SAP SD · Commande non reçue", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "SAP SD · Facture contestée", exact: true })).toHaveCount(0);
});

test("le rôle lecture seule consulte les demandes et garde un accès restreint", async ({ page }) => {
  await page.goto("/requests/new");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, "direction@example.com");
  await navigate(page, "Demandes");
  await expect(page.getByRole("link", { name: "Nouvelle demande" })).toHaveCount(0);
  await page.goto("/requests/new");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Votre rôle permet de consulter les demandes");
  await navigate(page, "Documents");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("button", { name: "Importer un PDF" })).toHaveCount(0);
  await navigate(page, "Pilotage");
  await expect(page.getByRole("heading", { name: "Ventes SAP SD" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Assistant", exact: true })).toHaveCount(0);
  expect((await page.request.get("/api/knowledge/stats")).status()).toBe(403);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
