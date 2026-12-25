const { chromium, request } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const output = path.join(__dirname, 'public', 'captures');
fs.mkdirSync(output, { recursive: true });
const base = 'http://127.0.0.1:32093';
const env = { ...process.env, PORT: '32093', WEDDING_DB: ':memory:', DEMO_ADMIN_PASSWORD: 'video-demo-local' };
delete env.DATABASE_URL;
delete env.RENDER;
const server = spawn(process.execPath, [path.join(root, 'server.js')], { cwd: root, env, stdio: 'pipe' });
server.stderr.on('data', chunk => process.stderr.write(chunk));

async function main() {
  let ready = false;
  for (let n = 0; n < 80; n++) {
    try { const res = await fetch(base + '/api/event'); if (res.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error('Serveur de démonstration indisponible');
  const client = await request.newContext({ baseURL: base });
  let res = await client.post('/api/login', { data: { role: 'admin', password: 'video-demo-local' } });
  if (!res.ok()) throw new Error('Connexion locale impossible');
  res = await client.post('/api/admin/guests', { data: { name: 'Élie Salumu', title: 'mr', partnerName: 'Bénédicte Manga', partnerTitle: 'mme', invitationType: 'couple' } });
  if (!res.ok()) throw new Error('Invitation fictive impossible : ' + await res.text());
  const invitation = await res.json();
  res = await client.put('/api/admin/experience', { data: { open: true } });
  if (!res.ok()) throw new Error('Ouverture locale impossible');
  await client.dispose();

  const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => console.error('Erreur de page:', error.message));
    await page.goto(base + '/invitation.html#invitation=' + encodeURIComponent(invitation.token), { waitUntil: 'networkidle' });
    // Reduced motion opens the invitation automatically after its data loads.
    await page.locator('#arrival-welcome').waitFor({ state: 'visible' });
    await page.locator('#drink-people .drink-person').first().waitFor({ state: 'visible' });
    await page.locator('#arrival-welcome').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(output, '01-bienvenue.png') });
    await page.locator('#drink-people').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 125));
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Élie Salumu seulement/ }).click();
    await page.screenshot({ path: path.join(output, '02-individuel.png') });
    await page.getByRole('button', { name: /Pour nous deux/ }).click();
    await page.screenshot({ path: path.join(output, '03-couple.png') });
    await page.getByRole('button', { name: /Bénédicte Manga seulement/ }).click();
    await page.screenshot({ path: path.join(output, '04-autre-personne.png') });
    const book = page.locator('#livre-dor');
    await book.scrollIntoViewIfNeeded();
    await page.locator('#guestbook-details summary').click();
    await page.locator('#guestbook-message').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(output, '05-livre-ouvert.png') });
    const message = 'Que votre amour grandisse chaque jour. Tous nos vœux de bonheur !';
    for (let i = 1; i <= 8; i++) {
      await page.locator('#guestbook-message').fill(message.slice(0, Math.ceil(message.length * i / 8)));
      await page.screenshot({ path: path.join(output, `06-saisie-${i}.png`) });
    }
    await context.close();
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.kill());
