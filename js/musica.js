// Píldora tipo Dynamic Island con la música que suena en el PC. Chispa (isla/chispa.py, _musica_movil_tick) sube
// la fila «musica» de Supabase; los botones ⏮ ⏯ ⏭ escriben «musica_orden» y el PC la recoge en unos 4 s.
// iOS no deja a una web leer la música del propio iPhone ni dibujar en su isla real: esto vive dentro de la app.
import * as Y from "./sync.js";

const FRESCA = 3 * 60000;          // el PC sube un latido cada minuto: sin noticias en 3 min, se esconde
const CIERRE = 10000;              // abierta sin tocar: se recoge sola a los 10 s
const SVG = {
  prev: '<path d="M6 5h2.4v14H6zM20 5.6v12.8a.8.8 0 0 1-1.2.7L9.6 12.7a.8.8 0 0 1 0-1.4l9.2-6.4a.8.8 0 0 1 1.2.7z"/>',
  next: '<path d="M15.6 5H18v14h-2.4zM4 5.6v12.8a.8.8 0 0 0 1.2.7l9.2-6.4a.8.8 0 0 0 0-1.4L5.2 4.9A.8.8 0 0 0 4 5.6z"/>',
  play: '<path d="M7 4.8v14.4a.9.9 0 0 0 1.4.8l11.2-7.2a.9.9 0 0 0 0-1.6L8.4 4A.9.9 0 0 0 7 4.8z"/>',
  pausa: '<path d="M6.5 4.5h3.6v15H6.5zM13.9 4.5h3.6v15h-3.6z"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[n]}</svg>`;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mmss = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

let m = null, abierta = false, cierre = 0, el = null, colorDe = { src: null, c: "255,255,255" };

/** ¿Hay que enseñar la píldora con este dato? (exportada para las pruebas) */
export function visible(d, ahora = Date.now()) {
  return !!(d && d.activa && (d.titulo || d.artista) && ahora - (d.t || 0) < FRESCA);
}
/** Posición actual en segundos: la que subió el PC más lo que ha sonado desde entonces. */
export function posicion(d, ahora = Date.now()) {
  const p = (d.pos || 0) + (d.playing ? (ahora - d.t) / 1000 : 0);
  return d.dur > 0 ? Math.min(p, d.dur) : p;
}

function crear() {
  el = document.createElement("div");
  el.id = "isla";
  el.hidden = true;
  el.innerHTML = `<div class="isla-c" data-isla="abrir"><img class="isla-tapa" alt=""><div class="isla-tit"><span></span></div><div class="isla-ondas">${"<i></i>".repeat(5)}</div></div>
  <div class="isla-g"><div class="isla-cab"><img class="isla-tapa" alt=""><div class="isla-txt"><b></b><small></small></div><div class="isla-ondas">${"<i></i>".repeat(5)}</div></div>
    <div class="isla-prog"><span class="iz"></span><div class="isla-barra"><i></i></div><span class="de"></span></div>
    <div class="isla-ctrl"><button data-isla="prev" aria-label="Anterior">${svg("prev")}</button><button data-isla="toggle" class="pp" aria-label="Reproducir o pausar"></button><button data-isla="next" aria-label="Siguiente">${svg("next")}</button></div></div>`;
  document.body.appendChild(el);
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-isla]");
    if (!b) return;
    ev.stopPropagation();
    if (b.dataset.isla === "abrir") { abrir(true); return; }
    abrir(true);                                   // tocar un botón alarga el tiempo abierta
    enviar(b.dataset.isla);
  });
  document.addEventListener("click", (ev) => { if (abierta && !el.contains(ev.target)) abrir(false); });
}

function abrir(si) {
  abierta = si;
  clearTimeout(cierre);
  if (si) cierre = setTimeout(() => abrir(false), CIERRE);
  pintar();
}

/** Color medio de la carátula (para las ondas), como la isla del PC. */
function colorTapa(src) {
  if (!src || colorDe.src === src) return;
  colorDe.src = src;
  const img = new Image();
  img.onload = () => {
    try {
      const c = document.createElement("canvas"); c.width = c.height = 8;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data; let r = 0, v = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; v += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4, k = 255 / Math.max(1, r / n, v / n, b / n);   // aclarado para que se vea sobre negro
      colorDe.c = [r, v, b].map((x) => Math.round(Math.min(255, (x / n) * k * 0.9 + 25))).join(",");
      el.style.setProperty("--onda", colorDe.c);
    } catch { /* sin color: blanco */ }
  };
  img.src = src;
}

export function pintar() {
  if (!el) crear();
  const ver = visible(m);
  document.getElementById("app")?.classList.toggle("con-isla", ver);
  if (!ver) { el.hidden = true; abierta = false; return; }
  el.hidden = false;
  el.classList.toggle("abierta", abierta);
  el.classList.toggle("pausa", !m.playing);
  const tapa = m.cover || "icons/icon-192.png";
  for (const i of el.querySelectorAll(".isla-tapa")) if (i.getAttribute("src") !== tapa) i.src = tapa;
  colorTapa(m.cover);
  const tit = el.querySelector(".isla-tit span");
  if (tit.textContent !== m.titulo) {
    tit.textContent = m.titulo || m.artista;
    tit.parentElement.classList.remove("larga");
    requestAnimationFrame(() => tit.parentElement.classList.toggle("larga", tit.scrollWidth > tit.parentElement.clientWidth + 2));
  }
  el.querySelector(".isla-txt b").textContent = m.titulo || "Sin título";
  el.querySelector(".isla-txt small").textContent = m.artista || "";
  el.querySelector(".pp").innerHTML = svg(m.playing ? "pausa" : "play");
  progreso();
}

/** Barra y tiempos (se llama cada segundo desde el reloj de app.js). */
export function progreso() {
  if (!el || el.hidden || !abierta || !m) return;
  const p = posicion(m), dur = m.dur || 0;
  el.querySelector(".isla-prog .iz").textContent = mmss(p);
  el.querySelector(".isla-prog .de").textContent = dur > 0 ? "-" + mmss(dur - p) : "--:--";
  el.querySelector(".isla-barra i").style.width = (dur > 0 ? (100 * p) / dur : 0) + "%";
}

export async function refrescar() {
  if (!Y.conectado() || document.hidden) return;
  try { m = await Y.leerUna("musica"); } catch { /* sin red: se queda lo último */ }
  pintar();
}

async function enviar(orden) {
  if (!m) return;
  if (orden === "toggle") {                       // respuesta al instante; lo real llega en el siguiente refresco
    m = { ...m, pos: posicion(m), t: Date.now(), playing: !m.playing };
    pintar();
  }
  try {
    await Y.subirUna("musica_orden", { orden, id: (crypto.randomUUID?.() || String(Math.random()).slice(2)), t: Date.now() });
  } catch { /* sin red */ }
  setTimeout(refrescar, 4500);                     // el PC la recoge en ≤ 4 s y sube el estado nuevo
}

export function iniciar() {
  crear();
  refrescar();
  setInterval(refrescar, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refrescar(); });
}
