import { expect, test, type Page } from "@playwright/test"

const price = (euros: string) => new RegExp(euros.replace(",", ",") + "\\s€")

const viewer = (page: Page) => page.getByRole("group", { name: /Vues du produit/ })

test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => window.localStorage.clear())
})

test("page loads without errors, overflow or broken images", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`))
  await page.goto("/")

  await expect(page.getByRole("heading", { level: 1, name: "Finger sleeves gaming" })).toBeVisible()
  await expect(page).toHaveTitle(/Finger sleeves gaming/)

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)

  const broken = await page.locator("img").evaluateAll((imgs) =>
    (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src)
  )
  expect(broken).toEqual([])
  expect(errors).toEqual([])
})

test("structured data describes the product and FAQ", async ({ page }) => {
  const raw = await page.locator('script[type="application/ld+json"]').textContent()
  const data = JSON.parse(raw ?? "[]") as { "@type": string; hasVariant?: unknown[] }[]
  const group = data.find((d) => d["@type"] === "ProductGroup")
  expect(group?.hasVariant).toHaveLength(15)
  expect(data.some((d) => d["@type"] === "FAQPage")).toBe(true)
})

test("viewer changes view with buttons, keyboard and thumbnails", async ({ page }) => {
  const v = viewer(page)
  await expect(v).toHaveAccessibleName(/Face \(1 sur 6\)/)

  await page.getByRole("button", { name: "Vue suivante" }).click()
  await expect(v).toHaveAccessibleName(/Dos \(2 sur 6\)/)

  await page.getByRole("button", { name: "Vue précédente" }).click()
  await page.getByRole("button", { name: "Vue précédente" }).click()
  await expect(v).toHaveAccessibleName(/Porté \(6 sur 6\)/)

  await v.focus()
  await page.keyboard.press("ArrowRight")
  await expect(v).toHaveAccessibleName(/Face \(1 sur 6\)/)

  await page.getByRole("button", { name: "Voir : Maille" }).click()
  await expect(v).toHaveAccessibleName(/Maille \(5 sur 6\)/)
  await expect(page.getByRole("button", { name: "Voir : Maille" })).toHaveAttribute("aria-pressed", "true")
})

test("dragging the viewer turns to the next view", async ({ page }) => {
  const v = viewer(page)
  const box = (await v.boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.7, y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width * 0.7 - i * 12, y)
  await page.mouse.up()
  await expect(v).toHaveAccessibleName(/Dos \(2 sur 6\)/)
})

test("colour, manufacturer and pack update price, reference and URL", async ({ page }) => {
  await page.getByRole("button", { name: "Rose quartz" }).click()
  await expect(page.getByText("Photos détaillées de ce coloris bientôt disponibles.")).toBeVisible()
  await expect(viewer(page)).toHaveAccessibleName(/La paire \(1 sur 5\)/)
  await expect(page).toHaveURL(/coloris=rose/)

  await page.getByRole("group", { name: "Fabricant" }).getByRole("button", { name: /Volt Carbon X/ }).click()
  await expect(page.getByText(/Réf\. VCX-ROS-01/)).toBeVisible()
  await expect(page.getByRole("button", { name: /Ajouter au panier/ })).toHaveText(price("7,90"))

  await page.getByRole("button", { name: /3 paires/ }).click()
  // 7,90 × 3 − 15 % = 20,15 ; saving 3,55
  await expect(page.getByRole("button", { name: /Ajouter au panier/ })).toHaveText(price("20,15"))
  await expect(page.getByText(/tu économises 3,55/)).toBeVisible()
  await expect(page.getByText(/Réf\. VCX-ROS-03/)).toBeVisible()
  await expect(page).toHaveURL(/fabricant=volt.*pack=3|pack=3.*fabricant=volt/)

  await expect(page.locator("th[aria-current]")).toHaveText(/Volt Carbon X/)

  // choosing from the comparison table selects that manufacturer too
  await page.getByRole("table").getByRole("button", { name: "Nexa Copper Elite" }).click()
  await expect(page.getByText(/Réf\. NCE-ROS-03/)).toBeVisible()
  await expect(
    page.getByRole("group", { name: "Fabricant" }).getByRole("button", { name: /Nexa Copper Elite/ })
  ).toHaveAttribute("aria-pressed", "true")
})

test("options can be preselected from the URL", async ({ page }) => {
  await page.goto("/?coloris=bleu&fabricant=nexa&pack=5")
  await expect(page.getByRole("button", { name: "Bleu glacier" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByText(/Réf\. NCE-BLE-05/)).toBeVisible()
  // 12,90 × 5 − 25 % = 48,38 (48,375 rounded)
  await expect(page.getByRole("button", { name: /Ajouter au panier/ })).toHaveText(price("48,38"))
})

test("unknown URL values fall back to defaults", async ({ page }) => {
  await page.goto("/?coloris=jaune&fabricant=x&pack=9")
  await expect(page.getByText(/Réf\. KL24-EME-01/)).toBeVisible()
})

test("cart adds, updates, empties and survives a reload", async ({ page }) => {
  const cartButton = page.getByRole("button", { name: /^Panier, / })
  await expect(cartButton).toHaveAccessibleName("Panier, 0 article")

  await page.getByRole("button", { name: /Ajouter au panier/ }).click()
  const sheet = page.getByRole("dialog", { name: "Ton panier" })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText("Kairo Labs Pro 24")).toBeVisible()
  await expect(sheet.getByText("KL24-EME-01")).toBeVisible()
  await expect(sheet.getByText(/Plus que 15,10\s€ pour la livraison offerte/)).toBeVisible()

  await sheet.getByRole("button", { name: "Ajouter un Pro 24 Émeraude" }).click()
  await sheet.getByRole("button", { name: "Ajouter un Pro 24 Émeraude" }).click()
  await expect(sheet.getByText(/Total/).locator("..")).toHaveText(price("29,70"))
  await expect(sheet.getByText("La livraison est offerte.")).toBeVisible()
  await expect(sheet.getByRole("button", { name: "Paiement bientôt disponible" })).toBeDisabled()

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(cartButton).toHaveAccessibleName("Panier, 3 articles")

  await page.reload()
  await expect(page.getByRole("button", { name: /^Panier, / })).toHaveAccessibleName("Panier, 3 articles")

  await page.getByRole("button", { name: /^Panier, / }).click()
  for (let i = 0; i < 3; i++) await sheet.getByRole("button", { name: "Retirer un Pro 24 Émeraude" }).click()
  await expect(sheet.getByText("Ton panier est vide.")).toBeVisible()
})

test("different options make separate cart lines", async ({ page }) => {
  await page.getByRole("button", { name: /Ajouter au panier/ }).click()
  const sheet = page.getByRole("dialog", { name: "Ton panier" })
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await page.getByRole("button", { name: "Violet néon" }).click()
  await page.getByRole("button", { name: /Ajouter au panier/ }).click()
  await expect(sheet.getByRole("listitem")).toHaveCount(2)
  await expect(sheet.getByText("KL24-VIO-01")).toBeVisible()
})

test("scroll story moves through the steps", async ({ page }) => {
  const story = page.locator("#details")
  const first = story.getByRole("heading", { name: "Ajusté au pouce." })
  const last = story.getByRole("heading", { name: "Prêt à jouer." })

  await story.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollTo(0, document.getElementById("details")!.offsetTop + 10))
  await expect(first).toBeVisible()
  await expect(last).toBeHidden()

  await page.evaluate(() => {
    const s = document.getElementById("details")!
    window.scrollTo(0, s.offsetTop + s.offsetHeight - window.innerHeight)
  })
  await expect(last).toBeVisible()
  await expect(first).toBeHidden()
})

test("FAQ answers open and header links reach their sections", async ({ page, isMobile }) => {
  await page.getByRole("button", { name: "Comment les laver ?" }).click()
  await expect(page.getByText(/À la main, à l'eau tiède/)).toBeVisible()

  if (!isMobile) {
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Fabricants" }).click()
    await expect(page.getByRole("heading", { name: "Comparer les fabricants" })).toBeInViewport()
  }
})
