import test from 'node:test';
import assert from 'node:assert/strict';

class Elemento {
  constructor() {
    this.hijos = [];
    this.eventos = {};
    this.clases = new Set();
    this.classList = {
      add: (clase) => this.clases.add(clase),
      remove: (clase) => this.clases.delete(clase),
      contains: (clase) => this.clases.has(clase),
      toggle: (clase, activo) => (activo ? this.clases.add(clase) : this.clases.delete(clase)),
    };
  }
  append(...nodos) {
    this.hijos.push(...nodos);
  }
  setAttribute(nombre, valor) {
    this[nombre] = valor;
  }
  removeAttribute(nombre) {
    delete this[nombre];
  }
  contains(nodo) {
    return this === nodo || this.hijos.includes(nodo);
  }
  addEventListener(nombre, accion) {
    this.eventos[nombre] = accion;
  }
  emitir(nombre, datos = {}) {
    return this.eventos[nombre]({ preventDefault() {}, target: this, ...datos });
  }
  querySelectorAll() {
    return this.hijos;
  }
  querySelector() {
    return this.hijos[0];
  }
  focus() {
    this.enFoco = true;
  }
  showModal() {
    this.abierto = true;
  }
  close() {
    this.abierto = false;
    this.emitir('close');
  }
  getBoundingClientRect() {
    return { left: 10, top: 10, right: 100, bottom: 100 };
  }
}
const pausa = () => new Promise((resolve) => setImmediate(resolve));
function preparar(t) {
  const nodos = new Map();
  const buscar = (selector) => {
    if (!nodos.has(selector)) nodos.set(selector, new Elemento());
    return nodos.get(selector);
  };
  const documento = Object.assign(new Elemento(), {
    body: new Elemento(),
    createElement: () => new Elemento(),
    getElementById: (id) => buscar('#' + id),
    querySelector: buscar,
    querySelectorAll: (selector) =>
      selector === '.journal-card[hidden]'
        ? buscar('#linkedin-posts').hijos.filter((el) => el.hidden)
        : [],
  });
  const formulario = buscar('#contact-form');
  formulario.append(new Elemento());
  formulario.action = 'https://formsubmit.co/demo';
  formulario.reportValidity = () => true;
  formulario.reset = () => {
    formulario.limpio = true;
  };
  buscar('#nav').append(new Elemento());
  Object.assign(buscar('#post-video'), {
    play: async () => {
      throw Error('Reproducción automática bloqueada');
    },
    pause() {
      this.pausado = true;
    },
    load() {
      this.recargado = true;
    },
  });
  class Datos extends URLSearchParams {
    constructor() {
      super({ nombre: 'Ejemplo' });
    }
  }
  const entorno = { document: documento, HTMLDialogElement: class {}, FormData: Datos };
  for (const [clave, valor] of Object.entries(entorno)) {
    const anterior = Object.getOwnPropertyDescriptor(globalThis, clave);
    Object.defineProperty(globalThis, clave, { value: valor, writable: true, configurable: true });
    t.after(() => {
      if (anterior) Object.defineProperty(globalThis, clave, anterior);
      else Reflect.deleteProperty(globalThis, clave);
    });
  }
  return { buscar, documento, formulario };
}
const ficha = {
  title: 'Nota',
  body: 'Texto de ejemplo',
  url: 'https://ejemplo.test',
  network: 'Instagram',
  images: ['uno.jpg', 'dos.jpg'],
};
const datos = {
  instagram: [
    { ...ficha, group: 'featured' },
    { ...ficha, group: 'quotes', images: ['uno.jpg'] },
    { ...ficha, type: 'Clip', video: 'ejemplo.mp4' },
  ],
  linkedin: Array.from({ length: 7 }, (_, i) => ({
    ...ficha,
    network: 'LinkedIn',
    images: i ? ['foto.jpg'] : [],
  })),
};

test('El menú devuelve el foco y la galería navega por botones, teclado y gestos', async (t) => {
  const { buscar, documento } = preparar(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json(datos));
  await import('../script.js');
  await pausa();
  const menu = buscar('.menu'),
    nav = buscar('#nav');
  menu.emitir('click');
  assert.ok(nav.clases.has('open'));
  documento.emitir('keydown', { key: 'Escape' });
  assert.equal(menu['aria-expanded'], 'false');
  assert.ok(menu.enFoco);
  menu.emitir('click');
  nav.hijos[0].emitir('click');
  assert.ok(!nav.clases.has('open'));
  menu.emitir('click');
  documento.emitir('focusin', { target: buscar('#year') });
  assert.ok(!nav.clases.has('open'));
  const modal = buscar('#post-dialog'),
    imagen = buscar('#post-image'),
    video = buscar('#post-video');
  buscar('#ig-featured').hijos[0].emitir('click');
  assert.ok(modal.abierto);
  assert.equal(imagen.src, 'uno.jpg');
  buscar('#previous').emitir('click');
  assert.equal(imagen.src, 'dos.jpg');
  buscar('#next').emitir('click');
  modal.emitir('keydown', { key: 'ArrowRight' });
  assert.equal(buscar('#image-counter').textContent, '2 / 2');
  modal.emitir('keydown', { key: 'ArrowLeft' });
  imagen.emitir('touchstart', { changedTouches: [{ clientX: 150 }] });
  imagen.emitir('touchend', { changedTouches: [{ clientX: 30 }] });
  assert.equal(imagen.src, 'dos.jpg');
  modal.emitir('click', { clientX: 40, clientY: 30 });
  assert.ok(modal.abierto);
  modal.emitir('click', { clientX: 5, clientY: 4 });
  assert.ok(!modal.abierto);
  buscar('#ig-remaining').hijos[0].emitir('click');
  assert.equal(video.src, 'ejemplo.mp4');
  assert.ok(imagen.hidden);
  buscar('.close').emitir('click');
  assert.ok(video.pausado && video.recargado);
  assert.equal(video.src, undefined);
  const notas = buscar('#linkedin-posts');
  assert.equal(notas.hijos[6].hidden, true);
  buscar('#more-posts').emitir('click');
  assert.equal(notas.hijos[6].hidden, false);
  notas.hijos[0].emitir('click');
  assert.ok(buscar('.modal-layout').clases.has('no-image'));
});
test('El formulario evita reenvíos y distingue confirmación, caída, demora y éxito', async (t) => {
  const { buscar, formulario } = preparar(t);
  let respuesta = () => Response.json({ success: true });
  const red = t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    if (url === 'content.json') return new Response(null, { status: 503 });
    assert.equal(url, 'https://formsubmit.co/ajax/demo');
    assert.equal(opciones.method, 'POST');
    return respuesta();
  });
  await import('../script.js?contacto');
  await pausa();
  assert.equal(buscar('#ig-featured').hijos[0].className, 'load-error');
  const boton = formulario.hijos[0],
    estado = buscar('#form-status');
  boton.disabled = true;
  await formulario.emitir('submit');
  assert.equal(red.mock.callCount(), 1);
  boton.disabled = false;
  for (const [simular, mensaje] of [
    [() => Response.json({ message: 'Activation' }), /confirmación/],
    [() => Response.json({ success: false }), /No pudimos enviar/],
    [
      () => {
        throw new TypeError();
      },
      /conectar/,
    ],
    [
      () => {
        throw new DOMException('demora', 'TimeoutError');
      },
      /demasiado/,
    ],
  ]) {
    respuesta = simular;
    await formulario.emitir('submit');
    assert.match(estado.textContent, mensaje);
    assert.equal(boton.disabled, false);
    assert.ok(!formulario.limpio);
  }
  respuesta = () => Response.json({ success: 'true' });
  await formulario.emitir('submit');
  assert.ok(formulario.limpio);
  assert.match(estado.textContent, /enviada/);
});
