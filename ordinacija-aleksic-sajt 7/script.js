document.documentElement.classList.add('js');

/* ---------- Mobilni meni ---------- */
const toggle = document.querySelector('.nav__toggle');
const menu = document.getElementById('mobile-menu');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Zatvori meni' : 'Otvori meni');
  menu.hidden = !open;
}
toggle.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

/* ---------- Ivica navigacije pri skrolu ---------- */
const nav = document.querySelector('.nav');
const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------- Tabovi usluga ---------- */
const tabs = [...document.querySelectorAll('.svc-tab')];

function selectTab(tab, focus = false) {
  tabs.forEach((t) => {
    const active = t === tab;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !active;
  });
  if (focus) tab.focus();
  // na telefonu su tabovi horizontalna traka: izabrani centriramo, da se vide i susedni
  const strip = tab.parentElement;
  if (strip.scrollWidth > strip.clientWidth) {
    const t = tab.getBoundingClientRect();
    const s = strip.getBoundingClientRect();
    strip.scrollBy({ left: t.left - s.left - (s.width - t.width) / 2, behavior: 'smooth' });
  }
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (e) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (e.key in keys) {
      e.preventDefault();
      selectTab(tabs[(i + keys[e.key] + tabs.length) % tabs.length], true);
    }
  });
});

// linkovi u futeru otvaraju odgovarajući tab
document.querySelectorAll('[data-tab]').forEach((link) => {
  link.addEventListener('click', () => selectTab(document.getElementById(link.dataset.tab)));
});

/* ---------- Radno vreme: status „otvoreno“ i današnji dan ---------- */
// [otvaranje, zatvaranje] u minutima od ponoći; indeks = Date.getDay() (0 = nedelja)
const HOURS = [null, [480, 1200], [480, 1200], [480, 1200], [480, 1200], [480, 1200], [480, 900]];
const DAY_NAMES = ['nedelju', 'ponedeljak', 'utorak', 'sredu', 'četvrtak', 'petak', 'subotu'];
const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// vreme u Čačku, bez obzira na vremensku zonu posetioca
const local = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Belgrade' }));
const today = local.getDay();
const nowMin = local.getHours() * 60 + local.getMinutes();

function openStatusText() {
  const h = HOURS[today];
  if (h && nowMin >= h[0] && nowMin < h[1]) return [true, `Otvoreno danas do ${fmt(h[1])}`];
  if (h && nowMin < h[0]) return [false, `Zatvoreno · otvaramo danas u ${fmt(h[0])}`];
  let d = (today + 1) % 7;
  while (!HOURS[d]) d = (d + 1) % 7;
  const when = d === (today + 1) % 7 ? 'sutra' : `u ${DAY_NAMES[d]}`;
  return [false, `Zatvoreno · otvaramo ${when} u ${fmt(HOURS[d][0])}`];
}

const [isOpen, statusText] = openStatusText();
document.querySelectorAll('[data-open-status]').forEach((status) => {
  status.classList.add(isOpen ? 'is-open' : 'is-closed');
  status.querySelector('.status__text').textContent = statusText;
});

document.querySelectorAll(`[data-day="${today}"]`).forEach((el) => el.classList.add('is-today'));

/* ---------- Aktivan link u navigaciji ---------- */
const navLinks = [...document.querySelectorAll('.nav__links a')];
// sve sekcije sa id-jem, redom kao na stranici - i one bez linka u navigaciji (npr. Utisci),
// da dok ste u njima ne ostane istaknut link prethodne sekcije
const spySections = [...document.querySelectorAll('main section[id]')];

function setActive(id) {
  navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`));
}

// Dok stranica skroluje posle klika na link, ne pratimo sekcije usput -
// inače bi svaki link između trenutnog i izabranog nakratko postao aktivan.
let spyLocked = false;
let unlockTimer;
function onScrollWhileLocked() {
  clearTimeout(unlockTimer);
  unlockTimer = setTimeout(() => {
    spyLocked = false;
    window.removeEventListener('scroll', onScrollWhileLocked);
  }, 150);
}
function lockSpy() {
  spyLocked = true;
  window.addEventListener('scroll', onScrollWhileLocked, { passive: true });
  onScrollWhileLocked();
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  lockSpy();
  setActive(link.getAttribute('href').slice(1));
});

// Aktivna je poslednja sekcija čiji je vrh prešao sredinu ekrana.
// Dok je hero u fokusu (nijedna sekcija nije stigla do sredine), nijedan link nije aktivan.
// Na samom dnu stranice aktivna je poslednja sekcija (Kontakt), čak i ako ne stigne do sredine.
function updateActiveFromScroll() {
  if (spyLocked) return;
  const line = window.innerHeight * 0.45;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  let current = null;
  spySections.forEach((s) => { if (s.getBoundingClientRect().top <= line) current = s.id; });
  if (atBottom && spySections.length) current = spySections[spySections.length - 1].id;
  setActive(current);
}

let spyFrame;
window.addEventListener('scroll', () => {
  cancelAnimationFrame(spyFrame);
  spyFrame = requestAnimationFrame(updateActiveFromScroll);
}, { passive: true });
window.addEventListener('resize', updateActiveFromScroll);
updateActiveFromScroll();

/* ---------- Pojavljivanje pri skrolu ---------- */
const reveal = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    // elementi iste grupe (tim, redovi galerije) kreću zajedno, a redosled daje transition-delay u CSS-u
    const group = entry.target.dataset.revealGroup;
    const targets = group ? document.querySelectorAll(`[data-reveal-group="${group}"]`) : [entry.target];
    targets.forEach((el) => { el.classList.add('is-visible'); reveal.unobserve(el); });
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = local.getFullYear(); });

/* ---------- FAQ: animirano otvaranje/zatvaranje, najviše jedno otvoreno ---------- */
const FAQ_MS = 350;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const faqItems = [...document.querySelectorAll('.qa')];

function setQa(item, open) {
  const body = item.querySelector('.qa__body');
  item.dataset.state = open ? 'open' : 'closed';
  const from = item.open ? body.getBoundingClientRect().height : 0;   // trenutna visina, i usred prekinute animacije
  item._anim?.cancel();

  if (reduceMotion.matches) { item.open = open; return; }

  item.open = true;
  const to = open ? body.scrollHeight : 0;
  item._anim = body.animate(
    [{ height: `${from}px`, opacity: open ? 0 : 1 },
     { height: `${to}px`, opacity: open ? 1 : 0 }],
    { duration: FAQ_MS, easing: 'cubic-bezier(.4, 0, .2, 1)' }
  );
  item._anim.onfinish = () => {
    item._anim = null;
    if (!open) item.open = false;
  };
}

faqItems.forEach((item) => {
  item.dataset.state = item.open ? 'open' : 'closed';
  item.querySelector('summary').addEventListener('click', (e) => {
    e.preventDefault();
    const open = item.dataset.state !== 'open';
    if (open) faqItems.forEach((other) => { if (other !== item && other.dataset.state === 'open') setQa(other, false); });
    setQa(item, open);
  });
});

/* ---------- Uvećan prikaz: galerija i profili zaposlenih ---------- */
// zajedničko: listanje u krug, strelice na tastaturi, prevlačenje, Esc, klik na zatamnjeni deo
function setupViewer(dialog, triggers, render) {
  if (!dialog || !triggers.length) return;
  const count = dialog.querySelector('[data-lb-count]');
  let current = 0;
  let opener = null;

  function show(i) {
    current = (i + triggers.length) % triggers.length;   // posle poslednjeg ide prvi
    render(triggers[current]);
    if (count) count.textContent = `${current + 1} / ${triggers.length}`;
  }

  triggers.forEach((btn, i) => btn.addEventListener('click', () => {
    opener = btn;
    show(i);
    document.documentElement.classList.add('lb-open');
    dialog.showModal();
    dialog.querySelector('[data-lb-next]').focus();
  }));
  dialog.querySelector('[data-lb-prev]').addEventListener('click', () => show(current - 1));
  dialog.querySelector('[data-lb-next]').addEventListener('click', () => show(current + 1));
  let leaving = false;   // link iz prikaza (npr. „Zakažite pregled“) vodi dalje - fokus ne vraćamo na sliku
  dialog.querySelectorAll('[data-lb-close]').forEach((b) => b.addEventListener('click', () => {
    leaving = b.tagName === 'A';
    dialog.close();
  }));

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.classList.contains('lightbox__figure')) dialog.close();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
  });   // Esc zatvara <dialog> sam

  let touchX = null;
  let touchY = null;
  dialog.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  dialog.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    // samo izrazito vodoravan pokret lista - skrolovanje teksta ne sme da promeni osobu
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('lb-open');
    if (!leaving) opener?.focus({ preventScroll: true });
    leaving = false;
  });
}

function loadInto(target, src) {
  target.classList.add('is-loading');
  target.onload = () => target.classList.remove('is-loading');
  target.src = src.currentSrc || src.src;
  target.alt = src.alt;
}

// galerija
const galleryBox = document.querySelector('.lightbox:not(.lightbox--profile)');
setupViewer(galleryBox, [...document.querySelectorAll('[data-lightbox]')], (btn) => {
  const img = btn.querySelector('img');
  loadInto(galleryBox.querySelector('.lightbox__img'), img);
  galleryBox.querySelector('[data-lb-caption]').textContent = img.alt;
});

// profili zaposlenih
const profileBox = document.querySelector('.lightbox--profile');
setupViewer(profileBox, [...document.querySelectorAll('[data-profile]')], (btn) => {
  const member = btn.closest('.member');
  loadInto(profileBox.querySelector('.profile__img'), btn.querySelector('img'));
  profileBox.querySelector('.profile__name').textContent = member.querySelector('.member__name').textContent;
  profileBox.querySelector('.profile__role').textContent = member.querySelector('.member__role').textContent;
  profileBox.querySelector('.profile__bio').textContent = member.querySelector('.member__bio').textContent;
});

/* ---------- Zakazivanje termina ---------- */
const form = document.querySelector('.booking-form');
const bookingBox = document.querySelector('.booking-dialog');
const field = Object.fromEntries(['usluga', 'lekar', 'dan', 'vreme', 'ime', 'telefon', 'email', 'napomena'].map((n) => [n, form.elements[n]]));

// Slobodni termini po danu u nedelji (1 = ponedeljak ... 6 = subota) - PRIMERI, zameniti stvarnim.
// Lekari nemaju zajedničke dane.
const SCHEDULE = {
  'lekar-1': {
    1: ['09:00', '10:00', '11:30', '13:00'],
    4: ['14:00', '15:30', '17:00', '18:30'],
    6: ['08:30', '10:00', '11:30'],
  },
  'lekar-2': {
    2: ['08:30', '10:00', '12:00', '13:30'],
    3: ['14:00', '15:00', '16:30', '18:00'],
    5: ['09:00', '10:30', '12:00', '15:00'],
  },
  terapija: {
    1: ['08:00', '09:30', '14:00', '16:00'],
    2: ['09:00', '11:00', '15:00', '17:30'],
    3: ['08:00', '10:30', '13:00', '18:30'],
    4: ['09:00', '11:30', '16:00'],
    5: ['08:30', '10:00', '14:30', '17:00'],
  },
  vezbe: {
    2: ['10:00', '16:00', '18:00'],
    4: ['08:30', '12:00', '17:00'],
    6: ['09:00', '10:30', '12:00'],
  },
  masaza: {
    1: ['10:00', '12:00', '17:00'],
    3: ['09:00', '11:30', '16:00'],
    5: ['11:00', '13:00', '18:00'],
    6: ['08:30', '11:00', '13:00'],
  },
  pilates: {},
};
// pilates prati raspored iz sekcije Pilates
document.querySelectorAll('.tt-day').forEach((day) => {
  SCHEDULE.pilates[day.dataset.day] = [...day.querySelectorAll('.slot')].map((s) => s.textContent.trim());
});

const BOOKING_DAYS = 21;   // koliko dana unapred može da se zakaže
const HOLIDAYS = ['1-1', '1-2', '1-7', '2-15', '2-16', '5-1', '5-2', '11-11'];   // neradni dani, mesec-dan
const WEEKDAYS = ['Nedelja', 'Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota'];
const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const scheduleFor = () => SCHEDULE[field.usluga.value === 'pregled' ? field.lekar.value : field.usluga.value];

// { '2026-12-28': { label, times } } - samo dani koji imaju bar jedan termin
function availableDays() {
  const schedule = scheduleFor();
  const days = {};
  if (!schedule) return days;
  for (let i = 0; i < BOOKING_DAYS; i++) {
    const d = new Date(local.getFullYear(), local.getMonth(), local.getDate() + i);
    if (HOLIDAYS.includes(`${d.getMonth() + 1}-${d.getDate()}`)) continue;
    const times = (schedule[d.getDay()] || []).filter((t) => i > 0 || toMin(t) > nowMin + 60);   // danas: bar sat unapred
    if (!times.length) continue;
    const iso = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    days[iso] = { label: `${WEEKDAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`, times };
  }
  return days;
}

function fillSelect(select, placeholder, options) {
  select.replaceChildren(new Option(placeholder, ''), ...options.map(([value, label]) => new Option(label, value)));
  select.disabled = !options.length;
}

function updateTimes() {
  const day = availableDays()[field.dan.value];
  fillSelect(field.vreme, day ? 'Izaberite vreme' : 'Prvo izaberite dan', day ? day.times.map((t) => [t, t]) : []);
}

function updateDays() {
  const days = Object.entries(availableDays()).map(([iso, d]) => [iso, d.label]);
  fillSelect(field.dan, days.length ? 'Izaberite dan' : 'Prvo izaberite lekara', days);
  updateTimes();
}

function updateService() {
  const exam = field.usluga.value === 'pregled';
  form.querySelector('[data-field-lekar]').hidden = !exam;
  field.lekar.value = '';
  ['lekar', 'dan', 'vreme'].forEach((n) => setError(n, ''));
  updateDays();
}

/* provera polja */
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;
const PHONE_RE = /^(\+381|0)6\d{7,8}$/;
const cleanPhone = (v) => v.replace(/[\s/-]/g, '');   // razmaci, crtice i kose crte ne smetaju

function errorFor(name) {
  const value = field[name].value.trim();
  if (name === 'lekar' && field.usluga.value !== 'pregled') return '';
  if (!value) return field[name].required ? 'Ovo polje je obavezno.' : '';
  if (name === 'email' && !EMAIL_RE.test(value)) return 'Email nije ispravan. Primer: ime@primer.com';
  if (name === 'telefon' && !PHONE_RE.test(cleanPhone(value))) return 'Broj nije ispravan. Primer: +381641234567 ili 0641234567';
  return '';
}

function setError(name, message) {
  const box = document.getElementById(`f-${name}-err`);
  box.textContent = message;
  box.hidden = !message;
  if (message) field[name].setAttribute('aria-invalid', 'true');
  else field[name].removeAttribute('aria-invalid');
}

field.usluga.addEventListener('change', updateService);
field.lekar.addEventListener('change', () => { ['dan', 'vreme'].forEach((n) => setError(n, '')); updateDays(); });
field.dan.addEventListener('change', () => { setError('vreme', ''); updateTimes(); });

Object.keys(field).forEach((name) => {
  const recheck = () => { if (field[name].hasAttribute('aria-invalid')) setError(name, errorFor(name)); };
  field[name].addEventListener('input', recheck);    // greška nestaje čim je polje ispravno
  field[name].addEventListener('change', recheck);
});
['email', 'telefon'].forEach((name) => field[name].addEventListener('blur', () => {
  if (field[name].value.trim()) setError(name, errorFor(name));
}));

// dugmad koja vode na formu unapred biraju uslugu: probni čas - pilates, masaža - masaža, sva ostala - specijalistički pregled
document.querySelectorAll('[data-service]').forEach((link) => link.addEventListener('click', () => {
  if (field.usluga.value === link.dataset.service) return;
  field.usluga.value = link.dataset.service;
  setError('usluga', '');
  updateService();
}));

/* potvrda */
let booking = null;

// TODO: forma još nije povezana sa servisom za slanje - podaci se NE šalju ordinaciji.
// Ovde ide slanje (npr. fetch ka servisu za forme); poruka o uspehu sme da se prikaže tek kada slanje uspe.
async function sendBooking(data) {}

function showStep(step) {
  bookingBox.querySelectorAll('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== step; });
  bookingBox.setAttribute('aria-labelledby', step === 'done' ? 'done-title' : 'confirm-title');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const names = Object.keys(field);
  names.forEach((name) => setError(name, errorFor(name)));
  const invalid = names.find((name) => field[name].hasAttribute('aria-invalid') && !field[name].disabled);
  if (invalid) { field[invalid].focus(); return; }

  const text = (name) => field[name].selectedOptions[0].textContent;
  booking = {
    Usluga: text('usluga'),
    Lekar: field.usluga.value === 'pregled' ? text('lekar') : '',
    Termin: `${text('dan')} ${field.dan.value.slice(0, 4)}. u ${field.vreme.value}`,
    'Ime i prezime': field.ime.value.trim(),
    Telefon: cleanPhone(field.telefon.value),
    Email: field.email.value.trim(),
    Napomena: field.napomena.value.trim(),
  };
  bookingBox.querySelector('.booking-summary').replaceChildren(...Object.entries(booking).filter(([, v]) => v).map(([k, v]) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = v;
    row.append(dt, dd);
    return row;
  }));
  showStep('confirm');
  document.documentElement.classList.add('lb-open');
  bookingBox.showModal();
  bookingBox.scrollTop = 0;
  bookingBox.querySelector('[data-booking-confirm]').focus({ preventScroll: true });
});

bookingBox.querySelector('[data-booking-confirm]').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  button.disabled = true;   // dvoklik ne sme da zakaže dva puta
  await sendBooking(booking);
  button.disabled = false;
  bookingBox.querySelector('[data-booking-done]').textContent =
    `${booking.Termin}. Potvrda će vam stići na telefon ${booking.Telefon}${booking.Email ? ` i na email ${booking.Email}` : ''}.`;
  form.reset();
  updateService();
  showStep('done');
  document.getElementById('done-title').focus();
});

bookingBox.querySelectorAll('[data-booking-close]').forEach((b) => b.addEventListener('click', () => bookingBox.close()));
bookingBox.addEventListener('click', (e) => {   // klik na zatamnjeni deo
  if (e.target !== bookingBox) return;
  const r = bookingBox.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) bookingBox.close();
});
bookingBox.addEventListener('close', () => document.documentElement.classList.remove('lb-open'));

updateService();   // i posle osvežavanja stranice, kada pregledač vrati stare vrednosti
