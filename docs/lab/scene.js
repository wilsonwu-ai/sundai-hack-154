import { nodes, routes, project, planned, flight } from './models.js';
const scene = document.querySelector('#scene');
// The only colours the drawings use: the Dubbs palette. Navy draws outlines and the main
// lines, gray draws secondary lines, rule is the lightest line, white is every fill.
const ink = '#08243A',
  gray = '#4D4D4D',
  rule = '#CED3D8',
  white = '#FFFFFF';
function svg(parent, tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}
const group = (parent, cls) => svg(parent, 'g', { class: cls });
function symbol(parent, id, x, y, size) {
  svg(parent, 'use', { href: 'lab/art.svg#' + id, x: x - size / 2, y: y - size / 2, width: size, height: size });
}
function star(parent, x, y, n) {
  svg(parent, 'path', {
    d: 'M-10 0Q0 0 0-12Q0 0 10 0Q0 0 0 12Q0 0-10 0Z',
    transform: 'translate(' + x + ' ' + y + ') scale(' + n + ')',
    fill: white,
    stroke: gray,
    'stroke-width': 2,
  });
}
function packet(parent, x, y, i) {
  svg(parent, 'circle', {
    cx: x,
    cy: y,
    r: 6,
    stroke: ink,
    fill: white,
    'stroke-width': 2,
    class: 'packet phase' + i + (x > 450 ? ' outgoing' : ''),
  });
}
function diagram({ id, picture }) {
  const layer = svg(scene, 'g', {
    fill: 'none',
    stroke: ink,
    'stroke-width': 3,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  });
  const sound = id === 'tonecom',
    wireless = sound || id === 'bluesecret';
  for (const x of [154, 746]) {
    svg(layer, 'ellipse', {
      cx: x,
      cy: 226,
      rx: picture[0] === 'laptop' && x === 154 ? 116 : 92,
      ry: 11,
      fill: rule,
      opacity: 0.65,
      stroke: 'none',
    });
  }
  if (wireless) {
    for (const side of [-1, 1]) {
      const waves = svg(layer, 'g', {
        class: side === 1 ? 'second' : 'first',
        transform: 'translate(450 130) scale(' + side + ' 1)',
      });
      for (let i = 0; i < 27; i++) {
        const h = 4 + Math.pow(Math.sin(i * 0.42), 2) * (30 + 18 * Math.sin(i * 0.79));
        const x = 84 + i * 4.9;
        svg(waves, 'path', {
          d: 'M' + x + ' ' + -h + 'V' + h,
          stroke: ink,
          'stroke-width': 3.1,
          class: 'wave phase' + (i % 6),
        });
      }
      for (let i = 0; i < 3; i++) {
        const r = 87 + i * 12;
        svg(waves, 'path', {
          d: 'M' + r * 0.66 + ' ' + -r * 0.75 + 'Q' + r * 1.35 + ' 0 ' + r * 0.66 + ' ' + r * 0.75,
          stroke: gray,
          opacity: 0.5,
          'stroke-width': 3,
          class: 'arc phase' + i * 2,
        });
      }
    }
    svg(layer, 'circle', { cx: 450, cy: 130, r: 84, fill: white, stroke: 'none' });
    svg(layer, 'circle', {
      cx: 450,
      cy: 130,
      r: 103,
      stroke: gray,
      'stroke-dasharray': '2 8',
      'stroke-width': 2,
    });
  } else {
    for (const x of [259, 534]) {
      svg(layer, 'path', { d: 'M' + x + ' 130h107', stroke: gray, 'stroke-dasharray': '4 8' });
      svg(layer, 'path', { d: 'M' + (x + 101) + ' 122l9 8-9 8', stroke: ink });
      packet(layer, x, 130, 0);
      packet(layer, x, 130, 3);
    }
    const stop = group(layer, 'stop');
    svg(stop, 'circle', { cx: 586, cy: 130, r: 16, fill: white, stroke: ink, 'stroke-width': 2 });
    svg(stop, 'path', { d: 'M579 123l14 14m0-14-14 14', stroke: ink, 'stroke-width': 4 });
    svg(layer, 'circle', {
      cx: 450,
      cy: 130,
      r: 91,
      stroke: gray,
      'stroke-dasharray': '2 8',
      'stroke-width': 2,
    });
  }
  symbol(layer, picture[0], 154, 124, wireless && !sound ? 232 : 206);
  symbol(layer, picture[2], 746, 124, picture[2] === 'phone' ? 214 : 201);
  const mid = group(layer, 'middle');
  symbol(mid, picture[1], 450, 130, wireless ? 175 : 150);
  if (wireless) {
    const glass = group(layer, 'lens');
    svg(glass, 'path', { d: 'm506 173 29 29', stroke: ink, 'stroke-width': 17 });
    svg(glass, 'path', { d: 'm506 173 29 29', stroke: white, 'stroke-width': 10 });
    svg(glass, 'circle', { cx: 488, cy: 155, r: 31, fill: white });
    svg(glass, 'circle', { cx: 488, cy: 155, r: 23, fill: white });
    svg(glass, 'path', { d: 'M476 155h6l4-11 6 22 4-11h5', stroke: ink });
  }
  const spark = group(layer, 'spark');
  star(spark, 46, 33, 0.95);
  star(spark, 627, 63, 1.12);
  star(spark, 286, 201, 0.8);
  star(spark, 839, 175, 0.86);
  for (const [x, y] of [
    [67, 16],
    [610, 81],
    [267, 188],
    [818, 193],
  ]) {
    svg(layer, 'circle', { cx: x, cy: y, r: 3, fill: gray, stroke: 'none' });
  }
}

export function routeMap(detour = true, threshold = 3) {
  scene.replaceChildren();
  const route = flight(detour);
  const xy = ([x, y]) => [56 + x * 9.6, 240 - y * 9];
  const line = (points, stroke, width, dash) =>
    svg(scene, 'polyline', {
      points: points.map((p) => xy(p).join(',')).join(' '),
      fill: 'none',
      stroke,
      'stroke-width': width,
      'stroke-linejoin': 'round',
      'stroke-dasharray': dash,
    });
  line(planned, rule, 24, 'none'); // wide pale band under the planned route
  line(planned, gray, 3, '9 6'); // planned route: dashed gray
  line(route.track, ink, 4, 'none'); // reported track: solid navy
  route.track.forEach((p, i) => {
    const [x, y] = xy(p),
      flagged = route.gaps[i] > threshold;
    svg(scene, 'circle', {
      cx: x,
      cy: y,
      r: flagged ? 10 : 6,
      stroke: ink,
      'stroke-width': 2.5,
      fill: flagged ? ink : white, // over the limit: a filled navy dot
    });
    if (route.gaps[i] === route.max)
      svg(scene, 'text', { x, y: y > 74 ? y - 23 : y + 37, class: 'maptext' }, route.max.toFixed(1) + ' km');
  });
  const plane = svg(scene, 'path', {
    d: 'M19 0 12-4 5-4-7-20H-12L-6-4-14-3-19-9H-22L-20 0-22 9H-19L-14 3-6 4-12 20H-7L5 4 12 4Z',
    fill: white,
    stroke: ink,
    'stroke-width': 2.5,
    'stroke-linejoin': 'round',
  });
  const path = 'M' + route.track.map((p) => xy(p).join(' ')).join(' L');
  svg(plane, 'animateMotion', { dur: '9s', repeatCount: 'indefinite', path, rotate: 'auto' });
}

export function network(angle = 0, selected = -1) {
  scene.replaceChildren();
  const coords = nodes.map((n) => {
    const [x, y, z] = project(n, angle);
    return [x, 126 + (y - 132) * 0.79, z * 0.9];
  });
  const path = routes[selected]?.path;
  for (const [i, j] of [
    [0, 1],
    [0, 2],
    [2, 3],
    [2, 4],
    [4, 5],
  ]) {
    const [x1, y1] = coords[i],
      [x2, y2] = coords[j];
    const active = !path || (path.includes(i) && path.includes(j));
    svg(scene, 'line', { x1, y1, x2, y2, stroke: active ? ink : rule, 'stroke-width': active ? 5 : 3 });
    if (active) {
      const dot = svg(scene, 'circle', { r: 6, fill: white, stroke: ink, 'stroke-width': 1.5 });
      svg(dot, 'animateMotion', {
        path: 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2,
        dur: '3.2s',
        repeatCount: 'indefinite',
      });
    }
  }
  coords
    .map(([x, y, z], i) => ({ x, y, z, i }))
    .sort((a, b) => a.z - b.z)
    .forEach(({ x, y, z, i }) => {
      const node = svg(scene, 'g', {
        transform: 'translate(' + x + ' ' + y + ') scale(' + z + ')',
        opacity: path && !path.includes(i) ? 0.56 : 1,
        stroke: ink,
        'stroke-width': 2.5,
        'stroke-linejoin': 'round',
      });
      // Three kinds of node, told apart without colour (the key under the picture matches):
      // on device = white, app services = pale rule gray, third party = white with a heavy outline.
      const color = i < 2 ? white : i === 5 ? white : rule;
      if (i === 5) node.setAttribute('stroke-width', 4.5);
      svg(node, 'path', { d: 'M0-26 28-12V14L0 29-28 14V-12Z', fill: color });
      svg(node, 'path', { d: 'M0-26 28-12 0 2-28-12Z', fill: white });
      svg(node, 'path', { d: 'M0 2V29L28 14V-12Z', fill: gray, 'fill-opacity': 0.22 });
      const above = [0, 3, 5].includes(i);
      svg(scene, 'text', { x, y: above ? y - 28 * z - 9 : y + 30 * z + 23, class: 'maptext' }, nodes[i][0]);
    });
}

export function draw(idea) {
  scene.replaceChildren();
  scene.removeAttribute('class');
  scene.setAttribute('aria-label', idea.question + ' ' + idea.labels.join(', '));
  if (idea.id === 'network') network();
  else if (idea.id === 'ads-b') routeMap();
  else diagram(idea);
  const labels = document.querySelector('#labels');
  labels.className = idea.id;
  labels.replaceChildren(
    ...idea.labels.map((text) => {
      const label = document.createElement('span');
      label.textContent = text;
      return label;
    }),
  );
}
