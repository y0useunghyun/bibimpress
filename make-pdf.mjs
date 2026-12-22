import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = process.argv[2] ?? 'http://localhost:8791/';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('./media/pdf/', import.meta.url);
const SHAPES = { phone: [390, 844], web: [1440, 900] };
const MARGIN = 1 / 6;
const TIMEOUT = 120000;

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--no-first-run',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'bibim-pdf-'))}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
process.on('exit', () => chrome.kill('SIGKILL'));
setTimeout(() => { throw new Error('시간 초과'); }, TIMEOUT).unref();

const port = await new Promise((resolve) => {
  let log = '';
  chrome.stderr.on('data', (data) => {
    log += data;
    const found = log.match(/127\.0\.0\.1:(\d+)/);
    if (found) resolve(found[1]);
  });
});
const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });

let lastId = 0;
const waiting = new Map();
let onIdle = () => {};
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) waiting.get(message.id)(message);
  else if (message.method === 'Page.lifecycleEvent' && message.params.name === 'networkIdle') onIdle(message.params.loaderId);
};
const send = async (method, params = {}) => {
  const id = ++lastId;
  const reply = await new Promise((resolve) => {
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
  if (reply.error) throw new Error(`${method}: ${reply.error.message}`);
  if (reply.result.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description);
  return reply.result;
};

const open = async (url) => {
  const idle = new Set();
  let check = () => {};
  onIdle = (loader) => { idle.add(loader); check(); };
  const { loaderId } = await send('Page.navigate', { url });
  await new Promise((resolve) => {
    check = () => { if (idle.has(loaderId)) resolve(); };
    check();
  });
};

const bind = async (height, isWide) => {
  await document.fonts.ready;
  if (!document.documentElement.classList.contains('wf-active')) throw new Error('글꼴을 못 불러옴');

  const loaded = async (photo) => {
    if (!photo.complete) await new Promise((resolve) => { photo.onload = photo.onerror = resolve; });
    if (!photo.naturalWidth) throw new Error(`사진을 못 불러옴: ${photo.src}`);
  };
  for (const video of document.querySelectorAll('video')) {
    const still = new Image(video.width, video.height);
    still.src = video.poster;
    if (!video.closest('.photos')) still.style.cssText = 'width: auto; height: 1lh; vertical-align: middle';
    video.replaceWith(still);
  }
  const photos = [...document.images];
  for (const photo of photos) {
    photo.loading = 'eager';
    await loaded(photo);
  }
  for (const photo of photos.filter(({ src }) => src.endsWith('.webp'))) {
    const canvas = document.createElement('canvas');
    canvas.width = photo.naturalWidth;
    canvas.height = photo.naturalHeight;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(photo, 0, 0);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.88); });
    photo.src = URL.createObjectURL(blob);
    await loaded(photo);
  }

  const nav = document.querySelector('nav');
  const pdf = document.querySelector('.pdf');
  pdf.querySelector('a').removeAttribute('href');
  pdf.querySelector('a').style.textDecoration = 'underline';
  const pages = [];
  const save = (section, page) => { page.querySelector('.pdf').open = true; };
  const add = (menu, act) => {
    const section = document.getElementById(menu).cloneNode(true);
    section.style.display = 'block';
    const links = nav.cloneNode(true);
    links.querySelectorAll('a').forEach((link) => {
      link.style.textDecoration = link.hash === `#${menu}` ? 'none' : 'underline';
    });
    const main = document.createElement('main');
    main.append(section);
    const page = document.createElement('div');
    page.className = 'home';
    page.style.minHeight = `${height - 1}px`;
    page.style.breakBefore = pages.length ? 'page' : 'auto';
    page.append(links, main);
    if (isWide || !act || act === save) page.append(pdf.cloneNode(true));
    if (isWide) {
      page.style.display = 'block';
      page.style.position = 'relative';
      links.style.cssText += 'position: absolute; inset: 0 auto auto 0';
      main.style.marginLeft = 'calc(25% + 1.5rem)';
      page.querySelector('.pdf').style.cssText = 'position: absolute; inset: auto auto 0 0';
    }
    act?.(section, page);
    page.querySelectorAll(':checked + img').forEach((photo) => { photo.style.maxHeight = `${height}px`; });
    pages.push(page);
  };
  const items = (section) => section.querySelectorAll(':scope > details');
  const enlarge = (item) => item.querySelectorAll('.photos input').forEach((box) => { box.checked = true; });
  const walk = (menu) => {
    add(menu);
    items(document.getElementById(menu)).forEach((item, index) => {
      const open = (section) => {
        items(section)[index].open = true;
        return items(section)[index];
      };
      const comments = (section) => {
        const inner = open(section).querySelector('details');
        inner.open = true;
        return inner;
      };
      add(menu, open);
      if (item.querySelector('.photos input')) add(menu, (section) => enlarge(open(section)));
      if (item.querySelector('details')) add(menu, comments);
      if (index === 0 && item.querySelector('details details')) {
        add(menu, (section) => { comments(section).querySelector('details').open = true; });
      }
    });
  };

  add('about');
  add('people');
  walk('reading');
  add('reading', (section) => { section.querySelector('.add details').open = true; });
  walk('doing');
  add('guest');
  add('guest', save);

  document.body.className = '';
  document.body.replaceChildren(...pages);
  await Promise.all([...document.images].map(loaded));
  return pages.length;
};

await send('Page.enable');
await send('Page.setLifecycleEventsEnabled', { enabled: true });
mkdirSync(OUT, { recursive: true });

for (const [shape, [width, height]] of Object.entries(SHAPES)) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: shape === 'phone' });
  await open(`${SITE}?${shape}`);
  const { result } = await send('Runtime.evaluate', { expression: `(${bind})(${height - 32}, ${shape === 'web'})`, awaitPromise: true });
  const { stream } = await send('Page.printToPDF', {
    printBackground: true, paperWidth: width / 96, paperHeight: height / 96,
    marginTop: MARGIN, marginBottom: MARGIN, marginLeft: MARGIN, marginRight: MARGIN, transferMode: 'ReturnAsStream',
  });
  const parts = [];
  for (let eof = false; !eof;) {
    const chunk = await send('IO.read', { handle: stream, size: 500000 });
    parts.push(Buffer.from(chunk.data, chunk.base64Encoded ? 'base64' : 'utf8'));
    eof = chunk.eof;
  }
  const pdf = Buffer.concat(parts);
  writeFileSync(new URL(`bibimpress-${shape}.pdf`, OUT), pdf);
  console.log(`bibimpress-${shape}.pdf 장면 ${result.value}개 ${Math.round(pdf.length / 1024)}KB`);
}
process.exit(0);
