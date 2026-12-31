const puppeteer = require('puppeteer');
const AppError = require('../../shared/errors/app-error');
const logger = require('../../shared/logger/logger');
const { renderResumeHtml, THEMES, MM_TO_PX } = require('./resume.render');
const { normalizeSettings } = require('./resume.schema');

let browserPromise = null;

function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer
      .launch({
        headless: true,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
      })
      .then((browser) => {
        browser.on('disconnected', () => {
          browserPromise = null;
        });
        return browser;
      })
      .catch((error) => {
        browserPromise = null;
        throw error;
      });
  }
  return browserPromise;
}

async function closeBrowser() {
  if (!browserPromise) return;
  try {
    const browser = await browserPromise;
    await browser.close();
  } catch (error) {
    logger.warn('Failed closing browser', { message: error.message });
  } finally {
    browserPromise = null;
  }
}

async function withRenderedPage(resume, settingsInput, level, work) {
  const settings = normalizeSettings(settingsInput, level);
  const theme = THEMES[settings.template] || THEMES.classic;
  const html = renderResumeHtml(resume, settings, { mode: 'print', level });

  let page;
  try {
    const browser = await getBrowser();
    page = await browser.newPage();
    // Resume HTML is self-contained; block every outbound request.
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = request.url();
      if (url.startsWith('data:') || url === 'about:blank') request.continue();
      else request.abort();
    });
    await page.setJavaScriptEnabled(true);
    // Measure at the exact printable width, otherwise line wrapping (and therefore page count) differs from the PDF.
    await page.emulateMediaType('print');
    await page.setViewport({ width: Math.floor((210 - theme.margin.side * 2) * MM_TO_PX), height: 1200 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const fit = await page.evaluate(() => window.__resumeFit || null);
    return await work(page, theme, fit);
  } catch (error) {
    logger.error('Resume render failed', { message: error.message });
    throw new AppError('Resume export failed. Make sure Chromium is available on the server.', 500, error.message);
  } finally {
    if (page) await page.close().catch(() => {});
  }
}

/** Returns { buffer, pages, scale, overflow } — a text-based (selectable, ATS-parsable) PDF. */
async function generateResumePdf(resume, settingsInput = {}, level) {
  return withRenderedPage(resume, settingsInput, level, async (page, theme, fit) => {
    const buffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: `${theme.margin.top}mm`,
        bottom: `${theme.margin.bottom}mm`,
        left: `${theme.margin.side}mm`,
        right: `${theme.margin.side}mm`,
      },
    });
    return { buffer: Buffer.from(buffer), pages: fit?.pages ?? null, scale: fit?.scale ?? 1, overflow: Boolean(fit?.overflow) };
  });
}

/** Measures the auto-fit result without producing a PDF (used to size the DOCX identically). */
async function measureFit(resume, settingsInput = {}, level) {
  return withRenderedPage(resume, settingsInput, level, async (page, theme, fit) => fit || { scale: 1, pages: null });
}

['SIGTERM', 'SIGINT'].forEach((signal) => {
  process.once(signal, () => closeBrowser().finally(() => process.exit(0)));
});

module.exports = { generateResumePdf, measureFit, closeBrowser };
