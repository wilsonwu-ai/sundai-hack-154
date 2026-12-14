import { ideas } from './ideas.js';
import { el, link, builtLinks } from './ui.js';
import { draw } from './scene.js';
import { mount } from './demo.js';

const $ = (id) => document.getElementById(id);
const number = (n) => String(n).padStart(2, '0');
const tabs = Array.from(document.querySelectorAll('[role=tab]'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scene = $('scene');
let paused = reduced.matches;
let controller,
  current,
  active = 'overview',
  mounted;
function setMotion(state) {
  paused = state;
  $('board').classList.toggle('paused', state);
  if (state) scene.pauseAnimations();
  else scene.unpauseAnimations();
  const label = (state ? 'Play' : 'Pause') + ' animation';
  $('motion').setAttribute('aria-label', label);
  $('motion').title = label;
  $('motion')
    .querySelector('use')
    .setAttribute('href', 'lab/art.svg#' + (state ? 'play' : 'pause'));
}
$('motion').onclick = () => setMotion(!paused);
$('reset').onclick = () => {
  scene.setCurrentTime(0);
  scene.getAnimations({ subtree: true }).forEach((a) => (a.currentTime = 0));
  setMotion(false);
};
reduced.onchange = () => setMotion(reduced.matches);

const url = (item, tab = active) => '#' + item.id + (tab === 'overview' ? '' : '/' + tab);
function displayTab(id) {
  active = id;
  for (const tab of tabs) {
    const selected = tab.id === id;
    tab.tabIndex = selected ? 0 : -1;
    tab.setAttribute('aria-selected', selected);
    $(tab.getAttribute('aria-controls')).hidden = !selected;
  }
  $('board').classList.toggle('demoing', id === 'try');
  if (id === 'try' && !mounted) {
    mount(current, $('demo'), controller.signal);
    mounted = true;
  }
  const i = ideas.indexOf(current);
  for (const [button, delta] of [
    ['prev', -1],
    ['next', 1],
  ]) {
    const dest = ideas[(i + delta + ideas.length) % ideas.length];
    $(button).href = url(dest);
    $(button).title = dest.name;
  }
  Array.from($('ideas').children).forEach((a, j) => {
    a.href = url(ideas[j]);
    if (i === j) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
function show() {
  const [slug, tab] = location.hash.slice(1).split('/');
  if (slug === 'idea' && current) return;
  // Keep old links to sections of the age-proof demo working.
  if (['issuer', 'site', 'phone', 'result', 'how', 'wrong', 'limits', 'check'].includes(slug)) {
    location.replace('over18.html#' + slug);
    return;
  }
  const idea = ideas.find((x) => x.id === slug) ?? ideas[0];
  const i = ideas.indexOf(idea);
  if (current !== idea) {
    controller?.abort();
    controller = new AbortController();
    mounted = false;
    current = idea;
    $('demo').replaceChildren();
    $('picker').selectedIndex = i;
    $('position').textContent = 'Idea ' + number(i + 1) + ' / ' + ideas.length;
    $('title').textContent = idea.name;
    $('topic').textContent = idea.topic;
    $('author').textContent = idea.author;
    document.title = idea.name + ' · Sundai Hack 154';
    draw(idea);
    setMotion(paused);
    $('simple').textContent = idea.simple;
    $('story').replaceChildren(
      ...['Situation', 'Task', 'Action', 'Result'].map((label, j) =>
        el(
          'div',
          'part',
          el('span', 'letter', label[0]),
          el('div', '', el('h2', '', label), el('p', '', idea.star[j])),
        ),
      ),
    );
    $('notes').replaceChildren(
      el('h2', '', idea.question),
      el('h3', '', idea.scope),
      el('p', '', idea.notes),
      el('h3', '', 'Limits'),
      el('p', '', idea.limit),
    );
    const links = [
      idea.source,
      idea.ref,
      // A project another team built at Hack 154 for this idea, if there is one.
      ...builtLinks(idea.built),
      ['View source on GitHub', 'https://github.com/wilsonwu-ai/sundai-hack-154/tree/main/docs/lab'],
    ].filter(Boolean);
    $('notes').append(el('div', 'refs', ...links.map((args) => link(...args))));
    window.scrollTo(0, 0);
  }
  displayTab(tabs.some((t) => t.id === tab) ? tab : 'overview');
  setMotion(paused);
}
document.querySelector('.skip').onclick = (event) => {
  event.preventDefault();
  $('idea').focus();
};
$('total').textContent = ideas.length;
ideas.forEach((item, i) => {
  const a = link('', url(item));
  a.append(el('span', 'num', number(i + 1)), el('span', '', item.name));
  $('ideas').append(a);
  $('picker').add(new Option(number(i + 1) + '   ' + item.name, item.id));
});
$('picker').onchange = () => (location.hash = url(ideas[$('picker').selectedIndex]));
tabs.forEach((tab, i) => {
  tab.onclick = () => {
    history.replaceState(null, '', url(current, tab.id));
    displayTab(tab.id);
    setMotion(paused);
    const panel = $(tab.getAttribute('aria-controls'));
    if (panel.getBoundingClientRect().bottom > innerHeight) {
      const top = tab.getBoundingClientRect().top - 10;
      if (top > 0) window.scrollBy(0, Math.min(top, panel.getBoundingClientRect().bottom - innerHeight + 30));
    }
  };
  tab.onkeydown = (e) => {
    const target = { ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3, Home: 0, End: 2 }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    tabs[target].focus();
    tabs[target].click();
  };
});
window.addEventListener('hashchange', show);
show();
