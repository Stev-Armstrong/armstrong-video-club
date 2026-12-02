const films = [
  ['After the Signal','Sci-fi',2026,104,262,'A radio operator catches a transmission from a city that disappeared forty years ago. The caller knows her name.'],
  ['Neon Mile','Thriller',2025,96,326,'A night courier crossing a rain-soaked city has one hour to deliver a parcel everyone seems to want.'],
  ['Dust Season','Drama',2024,112,29,'Two estranged brothers return home to repair their father’s cinema before the first rains.'],
  ['The Quiet Reef','Adventure',2026,89,182,'A diver and a young mapmaker follow a trail of glass bottles to an island missing from every chart.'],
  ['Room 307','Thriller',2025,101,9,'Every clock in the old hotel stops at 3:07. A concierge must find out who has been checking in after midnight.'],
  ['Paper Satellites','Sci-fi',2024,95,209,'A teenager builds a receiver from spare parts and befriends someone on the other side of the moon.'],
  ['Sunday Market','Drama',2026,108,42,'When a city market closes for renovation, its vendors decide to hold one last Sunday together.'],
  ['Under Black Water','Adventure',2025,98,157,'A survey team follows a flooded railway into a valley that was supposed to be empty.'],
  ['Last Train Home','Drama',2023,94,13,'Five strangers share the last train on New Year’s Eve. Each has a different reason to miss their stop.'],
  ['The Violet Hour','Thriller',2026,107,280,'A photographer discovers that the people in her contact sheets remember events that never happened.'],
  ['Orbit 09','Sci-fi',2025,117,237,'A salvage crew finds an abandoned spacecraft still carrying a signal from Earth’s future.'],
  ['Maps of Fire','Adventure',2024,102,350,'An apprentice cartographer follows a line of lanterns into the mountains to find a lost expedition.'],
  ['Soft Static','Sci-fi',2023,92,118,'A repair technician discovers an old television that can tune into the dreams of nearby strangers.'],
  ['Island of Kites','Adventure',2024,83,192,'A kite maker competes in a coastal race where the winds change the course every hour.'],
  ['A Place for Rain','Drama',2025,110,63,'An architect comes home to build a library and finds her mother’s old notebooks hidden in the walls.'],
  ['Exit at Dawn','Thriller',2026,99,303,'A bus driver on the first morning route spots the same passenger waiting at every stop.']
].map(([title, genre, year, minutes, hue, synopsis], id) => ({title, genre, year, minutes, hue, synopsis, id}));

const byId = id => document.getElementById(id);
const viewport = byId('viewport');
const world = document.querySelector('.world');
const fixtures = byId('fixtures');
const store = byId('store');
const dialog = byId('details');
const caseModel = byId('case');
const genres = [...new Set(films.map(film => film.genre))].sort();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const memoryKey = 'armstrong-video-club-watchlist';
let savedFilms = new Set();
let mode = 'aisle';
let selection = null;
let source = [];
let angle = -18;
let tilt = 5;
let distance = 0;
let yaw = 0;
let targetDistance = 0;
let targetYaw = 0;
let cameraFrame = null;
let lookGesture;
let caseGesture;

try {
  const entries = JSON.parse(localStorage.getItem(memoryKey) || '[]');
  if (Array.isArray(entries)) savedFilms = new Set(entries.filter(id => Number.isInteger(id) && films[id]));
} catch { /* The watchlist can still work in memory. */ }

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  if (tag === 'button') node.type = 'button';
  return node;
}

function poster(film, tag = 'span', className = '') {
  const cover = element(tag, 'poster ' + className);
  cover.style.setProperty('--hue', film.hue);
  cover.style.setProperty('--sun', 29 + (film.id * 17 % 54) + '%');
  cover.dataset.art = film.id % 4;
  cover.append(element('small', '', film.genre), element('strong', '', film.title));
  return cover;
}

function buildStore() {
  for (const side of ['left', 'right']) {
    const rack = element('div', 'rack ' + side);
    for (let row = 0; row < 4; row += 1) {
      const rail = element('div', 'rail');
      rail.style.top = 116 + row * 77 + 'px';
      rack.append(rail);
      for (let column = 0; column < 41; column += 1) {
        const offset = side === 'left' ? 0 : 7;
        const film = films[(column + row * 5 + offset) % films.length];
        const cover = poster(film, 'span', 'shelf-film');
        cover.dataset.film = film.id;
        cover.style.left = 15 + column * 58 + 'px';
        cover.style.top = 55 + row * 77 + 'px';
        rack.append(cover);
      }
    }
    for (let section = 0; section < 5; section += 1) {
      const label = genres[(section + (side === 'left' ? 0 : 2)) % genres.length];
      const sign = element('span', 'sign', label.toUpperCase());
      sign.style.left = 180 + section * 440 + 'px';
      rack.append(sign);
    }
    fixtures.append(rack);
  }
  for (let position = 160; position < 2300; position += 230) {
    const light = element('div', 'light');
    light.style.transform = 'translate3d(0,-214px,' + -position + 'px) rotateX(90deg)';
    fixtures.append(light);
  }
}

function paintCamera() {
  cameraFrame = null;
  const ease = reducedMotion.matches ? 1 : .25;
  distance += (targetDistance - distance) * ease;
  yaw += (targetYaw - yaw) * ease;
  const perspective = parseFloat(getComputedStyle(viewport).perspective) || 600;
  world.style.transform = 'translateZ(' + perspective * .81 + 'px) rotateY(' + yaw + 'deg) translateZ(' + distance + 'px)';
  if (Math.abs(targetDistance - distance) > .3 || Math.abs(targetYaw - yaw) > .05) scheduleCamera();
}

function scheduleCamera() {
  if (cameraFrame === null) cameraFrame = requestAnimationFrame(paintCamera);
}

function move(depth = 0, turn = 0, home = false) {
  targetDistance = home ? 0 : Math.max(0, Math.min(1860, targetDistance + depth));
  targetYaw = home ? 0 : Math.max(-73, Math.min(73, targetYaw + turn));
  store.classList.toggle('moving', targetDistance > 25 || Math.abs(targetYaw) > 7);
  byId('aisle-position').textContent = targetDistance < 35 ? 'Entrance' : 'Aisle · ' + Math.round(targetDistance / 18.6) + '%';
  scheduleCamera();
}

const moves = {forward:[135,0], back:[-135,0], left:[0,18], right:[0,-18], home:[0,0,true]};
document.querySelector('.controls').addEventListener('click', event => {
  const button = event.target.closest('[data-move]');
  if (button) move(...moves[button.dataset.move]);
});
window.addEventListener('resize', scheduleCamera);
viewport.addEventListener('wheel', event => {
  event.preventDefault();
  const direction = event.deltaMode === 0 ? event.deltaY : event.deltaY * 35;
  move(Math.max(-160, Math.min(160, direction * .75)));
}, {passive:false});
viewport.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  lookGesture = {id:event.pointerId, x:event.clientX, y:event.clientY, moved:false, film:event.target.closest('[data-film]')};
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener('pointermove', event => {
  if (lookGesture?.id !== event.pointerId) return;
  const dx = event.clientX - lookGesture.x;
  const dy = event.clientY - lookGesture.y;
  if (!lookGesture.moved && Math.hypot(dx, dy) < 5) return;
  lookGesture.moved = true;
  lookGesture.x = event.clientX;
  lookGesture.y = event.clientY;
  move(-dy * 3.8, dx * .23);
});
viewport.addEventListener('pointerup', event => {
  if (lookGesture?.id !== event.pointerId) return;
  const {moved, film} = lookGesture;
  lookGesture = null;
  if (!moved && film) showFilm(films[Number(film.dataset.film)], films);
});
viewport.addEventListener('pointercancel', () => { lookGesture = null; });
document.addEventListener('keydown', event => {
  if (mode !== 'aisle' || dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = {ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',w:'forward',a:'left',s:'back',d:'right',Home:'home'}[event.key];
  if (!key) return;
  event.preventDefault();
  move(...moves[key]);
});

function changeMode(nextMode) {
  mode = nextMode;
  const isAisle = mode === 'aisle';
  store.hidden = !isAisle;
  byId('library').hidden = isAisle;
  for (const name of ['aisle','catalog','saved']) byId(name).setAttribute('aria-pressed', String(mode === name));
  if (isAisle) {
    scheduleCamera();
  } else {
    byId('library-title').textContent = mode === 'saved' ? 'Watchlist' : 'Catalogue';
    byId('search').value = '';
    byId('genre').value = '';
    renderLibrary();
    byId('library-title').focus();
  }
}

function renderLibrary() {
  const query = byId('search').value.trim().toLowerCase();
  const genre = byId('genre').value;
  const matches = films.filter(film => {
    const inMode = mode !== 'saved' || savedFilms.has(film.id);
    return inMode && (!genre || film.genre === genre) && (film.title + ' ' + film.genre).toLowerCase().includes(query);
  });
  byId('results').textContent = matches.length ? matches.length + (matches.length === 1 ? ' film' : ' films') :
    mode === 'saved' && !savedFilms.size ? 'Your watchlist is empty. Open a film to save it here.' : 'No films match your search.';
  byId('grid').replaceChildren(...matches.map(film => {
    const tile = element('button', 'tile');
    tile.setAttribute('aria-label', film.title);
    tile.append(poster(film), element('span', '', film.genre + ' · ' + film.year));
    tile.addEventListener('click', () => showFilm(film, matches));
    return tile;
  }));
}

function updateSaveButton() {
  const saved = savedFilms.has(selection?.id);
  byId('toggle-save').textContent = saved ? 'Remove from watchlist' : 'Add to watchlist';
  byId('toggle-save').setAttribute('aria-pressed', String(saved));
  byId('count').textContent = savedFilms.size;
}

function rotateCase() {
  caseModel.style.transform = 'rotateY(' + angle + 'deg) rotateX(' + tilt + 'deg)';
}

function showFilm(film, list) {
  selection = film;
  source = list;
  byId('film-title').textContent = film.title;
  byId('meta').textContent = film.genre + ' · ' + film.year + ' · ' + film.minutes + ' min';
  byId('synopsis').textContent = film.synopsis;
  caseModel.replaceChildren(poster(film), element('div', 'case-back', film.synopsis),
    element('div', 'spine', film.title), element('div', 'spine left-spine', film.title));
  angle = -18;
  tilt = 5;
  rotateCase();
  updateSaveButton();
  byId('previous').disabled = source.length < 2;
  byId('next').disabled = source.length < 2;
  if (!dialog.open) dialog.showModal();
}

function stepFilm(direction) {
  const index = source.indexOf(selection);
  showFilm(source[(index + direction + source.length) % source.length], source);
}

byId('next').addEventListener('click', () => stepFilm(1));
byId('previous').addEventListener('click', () => stepFilm(-1));
byId('rotate').addEventListener('click', () => { angle += 90; rotateCase(); });
byId('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  if (mode === 'saved') {
    renderLibrary();
    byId('library-title').focus();
  }
});
caseModel.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  caseGesture = {id:event.pointerId, x:event.clientX, y:event.clientY, angle, tilt};
  caseModel.classList.add('dragging');
  caseModel.setPointerCapture(event.pointerId);
});
caseModel.addEventListener('pointermove', event => {
  if (caseGesture?.id !== event.pointerId) return;
  angle = caseGesture.angle + (event.clientX - caseGesture.x) * 1.2;
  tilt = Math.max(-55, Math.min(55, caseGesture.tilt - (event.clientY - caseGesture.y) * .65));
  rotateCase();
});
caseModel.addEventListener('lostpointercapture', () => { caseGesture = null; caseModel.classList.remove('dragging'); });
byId('toggle-save').addEventListener('click', () => {
  if (savedFilms.has(selection.id)) savedFilms.delete(selection.id);
  else savedFilms.add(selection.id);
  try { localStorage.setItem(memoryKey, JSON.stringify([...savedFilms])); } catch { /* Session state remains available. */ }
  updateSaveButton();
});
for (const name of ['aisle','catalog','saved']) byId(name).addEventListener('click', () => changeMode(name));
for (const genre of genres) byId('genre').add(new Option(genre, genre));
byId('search').addEventListener('input', renderLibrary);
byId('genre').addEventListener('change', renderLibrary);
buildStore();
updateSaveButton();
scheduleCamera();
