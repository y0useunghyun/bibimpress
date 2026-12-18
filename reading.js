const SUPABASE_URL = 'https://raivunwwcyjgmxulnmyk.supabase.co';
const SUPABASE_KEY = 'sb_publishable__FseLsZEXBrI4NrFkS4lVw_akN7OnrS';

const COLORS = {
  주희: 'juhee', 다영: 'dayoung', 승현: 'seunghyun', 예슬: 'yeseul', 희연: 'heeyeon', 태환: 'taehwan',
  혜린: 'hyerin', 혜진: 'hyejin', 명선: 'myeongsun', 승재: 'seungjae', 연미: 'yeonmi',
};
const MESSAGES = {
  not_connected: '아직 저장할 곳이 연결되지 않았어요.',
  slow_down: '한꺼번에 너무 많이 올라왔어요. 나중에 다시 눌러주세요.',
  too_many: '발췌 사진은 30장까지예요.',
  bad_photo: '못 읽는 사진이 있어요. JPG나 PNG로 올려주세요.',
};
const MAX_PHOTOS = 30;
const PHOTO_SIZE = 1600;

const connected = Boolean(SUPABASE_URL && SUPABASE_KEY);

const request = async (path, body, type = 'application/json') => {
  if (!connected) throw new Error('not_connected');
  const response = await fetch(`${SUPABASE_URL}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { apikey: SUPABASE_KEY, ...(body && { 'Content-Type': type }) },
    body,
  });
  const text = await response.text();
  const data = text && JSON.parse(text);
  if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
  return data;
};

const call = (name, values) => request(`rest/v1/rpc/${name}`, JSON.stringify(values));

const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};

const endsWithConsonant = (word) => {
  const last = word.replace(/[^가-힣a-z0-9]/gi, '').slice(-1);
  if (/[가-힣]/.test(last)) return (last.charCodeAt(0) - 0xac00) % 28 > 0;
  return /[013678bcgklmnpqt]/i.test(last);
};

const oneLine = (text) => text.trim().replace(/\s+/g, ' ');

const saved = () => {
  try {
    return JSON.parse(localStorage.getItem('bibim')) || {};
  } catch {
    return {};
  }
};

const remember = (name) => {
  try {
    localStorage.setItem('bibim', JSON.stringify({ name }));
  } catch {
    return;
  }
};

const growAreas = (form) => {
  if (CSS.supports('field-sizing', 'content')) return;
  form.querySelectorAll('textarea').forEach((area) => {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + area.offsetHeight - area.clientHeight}px`;
  });
};

const onSubmit = (form, save) => {
  const button = form.querySelector('button');
  const status = form.querySelector('output');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = '';
    try {
      await save(form.elements, (message) => { status.textContent = message; });
      form.reset();
      form.dispatchEvent(new Event('input'));
      status.textContent = '';
    } catch (error) {
      status.textContent = MESSAGES[error.message] || '못 올렸어요. 다시 눌러주세요.';
    } finally {
      button.disabled = false;
    }
  });
};

const prepareForm = (details, save) => {
  const form = details.querySelector('form');
  form.elements.name.append(...Object.keys(COLORS).map((name) => element('option', { textContent: name })));
  const mix = () => {
    const { name, title, cover, pages } = form.elements;
    form.className = COLORS[name.value] || '';
    growAreas(form);
    if (!title) return;
    form.querySelector('.subject').textContent = name.value && !endsWithConsonant(name.value) ? '는' : '은';
    form.querySelector('.object').textContent = title.value && !endsWithConsonant(title.value) ? '를' : '을';
    [cover, pages].forEach((input) => {
      input.nextElementSibling.textContent = input.files.length ? `${input.files.length}장 골랐어요` : '사진 고르기';
    });
  };
  form.addEventListener('input', mix);
  details.addEventListener('toggle', () => {
    if (!details.open) return;
    form.elements.name.value ||= saved().name || '';
    mix();
  });
  onSubmit(form, async (fields, report) => {
    await save(fields, report);
    remember(fields.name.value);
    details.open = false;
  });
};

const addComment = ({ book, name, body }) => {
  const comments = document.getElementById(book);
  if (!comments) return;
  const comment = element('span', { className: COLORS[name] || '', textContent: `${name}: ${body}` });
  comments.insertBefore(comment, comments.querySelector('details'));
};

const addCommentForm = (comments) => {
  comments.append(document.getElementById('comment-form').content.cloneNode(true));
  prepareForm(comments.querySelector('details'), async ({ name, body }) => {
    const comment = { book: comments.id, name: name.value, body: body.value.trim() };
    await call('add_book_comment', { p_book: comment.book, p_name: comment.name, p_body: comment.body });
    addComment(comment);
  });
};

const addBook = ({ id, folder, name, title, author, publisher, body, photos }) => {
  const color = COLORS[name] || '';
  const subject = endsWithConsonant(name) ? '은' : '는';
  const object = endsWithConsonant(title) ? '을' : '를';
  const source = [author, publisher].filter(Boolean).join(', ');
  const images = photos.map(({ n, w, h }) => element(
    'label', {},
    element('input', { type: 'checkbox' }),
    element('img', {
      loading: 'lazy',
      width: w,
      height: h,
      alt: `${name}${endsWithConsonant(name) ? '이' : '가'} 가져온 책 ${n === 0 ? '표지' : `발췌 ${n}`}`,
      src: `${SUPABASE_URL}/storage/v1/object/public/books/${folder}/${n}.jpeg`,
    }),
  ));
  const comments = element('details', { id: `book-${id}` }, element('summary', { textContent: '댓글' }));
  const book = element(
    'details', {},
    element('summary', { className: color, textContent: `${name}${subject} 「${title}」(${source})${object} 가져왔다.` }),
    ...(images.length ? [element('div', { className: 'photos' }, ...images)] : []),
    element('span', { className: color, textContent: body }),
    comments,
  );
  document.querySelector('#reading > button').before(book, ' ');
  addCommentForm(comments);
  return book;
};

const shrink = async (file) => {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('bad_photo'); });
  const scale = Math.min(1, PHOTO_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = element('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.85); });
  if (!blob) throw new Error('bad_photo');
  return { blob, w: canvas.width, h: canvas.height };
};

const saveBook = async ({ name, title, author, publisher, cover, pages, body }, report) => {
  if (pages.files.length > MAX_PHOTOS) throw new Error('too_many');
  const files = [...[...cover.files].map((file) => [0, file]), ...[...pages.files].map((file, index) => [index + 1, file])];
  const folder = await call('start_book', {});
  const photos = [];
  for (const [n, file] of files) {
    report(`사진 올리는 중 ${photos.length + 1}/${files.length}`);
    const { blob, w, h } = await shrink(file);
    await request(`storage/v1/object/books/${folder}/${n}.jpeg`, blob, 'image/jpeg');
    photos.push({ n, w, h });
  }
  const book = {
    folder, photos, name: name.value, title: oneLine(title.value), author: oneLine(author.value),
    publisher: publisher.value.trim(), body: body.value.trim(),
  };
  const id = await call('add_book', {
    p_folder: folder, p_name: book.name, p_title: book.title, p_author: book.author,
    p_publisher: book.publisher, p_body: book.body, p_photos: photos,
  });
  const added = addBook({ ...book, id });
  added.open = true;
  added.scrollIntoView({ block: 'nearest' });
};

const addGuest = ({ id, name, body }) => {
  const palette = Object.values(COLORS);
  document.querySelector('#guest form').after(
    element('p', { className: palette[id % palette.length], textContent: `${name}: ${body}` }),
  );
};

const startGuestbook = async () => {
  const form = document.querySelector('#guest form');
  const { name: nameInput, body: area } = form.elements;
  const { size } = nameInput;
  const { cols } = area;
  form.addEventListener('input', () => {
    nameInput.size = Math.max(size, nameInput.value.length * 2);
    area.cols = Math.max(cols, area.value.length * 2);
    growAreas(form);
  });
  onSubmit(form, async ({ name, body }) => {
    const guest = { name: oneLine(name.value), body: oneLine(body.value) };
    const id = await call('add_guest', { p_name: guest.name, p_body: guest.body });
    addGuest({ ...guest, id });
  });
  try {
    const guests = await request('rest/v1/guestbook?select=id,name,body&order=id');
    guests.forEach(addGuest);
  } catch {
    form.after('방명록을 불러오지 못했어요.');
  }
};

const start = async () => {
  document.querySelectorAll('#reading details[id]').forEach(addCommentForm);
  prepareForm(document.querySelector('.add details'), saveBook);
  if (!connected) return;
  try {
    const [books, comments] = await Promise.all([
      request('rest/v1/books?select=id,folder,name,title,author,publisher,body,photos&order=id'),
      request('rest/v1/book_comments?select=book,name,body&order=created_at,id'),
    ]);
    books.forEach(addBook);
    comments.forEach(addComment);
  } catch {
    document.getElementById('reading').append('새로 올라온 글을 불러오지 못했어요.');
  }
};

start();
startGuestbook();
