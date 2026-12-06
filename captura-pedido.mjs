// Conserva los valores resueltos por la hoja de estilos en el viewport del detalle.
const propiedades = `
  box-sizing display position inset width height min-width max-width min-height max-height
  padding margin border-top border-right border-bottom border-left border-radius background color box-shadow overflow
  flex flex-flow gap align-items align-self justify-content justify-items
  grid-template-columns grid-template-rows grid-auto-flow place-items
  font-family font-size font-weight font-style font-stretch font-variant-numeric letter-spacing text-transform text-align text-decoration
  text-wrap white-space overflow-wrap text-overflow line-height list-style
  object-fit object-position fill stroke stroke-width stroke-linecap stroke-linejoin
`.trim().split(/\s+/);

const datosDeBlob = blob => new Promise((resolve,reject) => {
  const lector = new FileReader();
  lector.onload = () => resolve(lector.result);
  lector.onerror = () => reject(lector.error);
  lector.readAsDataURL(blob);
});

let fuenteLocal;
function fuenteParaCaptura(){
  fuenteLocal ??= (async () => {
    const enlace = document.querySelector('link[href^="https://fonts.googleapis.com/css2?family=Plus"]');
    if (!enlace) return "";
    const signal = AbortSignal.timeout(3500);
    const css = await (await fetch(enlace.href,{signal})).text();
    const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]))];
    let local = css;
    for (const [url,data] of await Promise.all(urls.map(async url => [url,await datosDeBlob(await (await fetch(url,{signal})).blob())])))
      local = local.replaceAll(url,data);
    return local;
  })().catch(() => { fuenteLocal = undefined; return ""; });
  return fuenteLocal;
}

export async function capturarCuerpoPedido(cuerpo, ancho, fondo, signal){
  const fuente = await fuenteParaCaptura();
  signal.throwIfAborted();
  const alto = Math.ceil(cuerpo.getBoundingClientRect().height);
  const copia = cuerpo.cloneNode(true);
  const nodos = [cuerpo,...cuerpo.querySelectorAll("*")];
  [copia,...copia.querySelectorAll("*")].forEach((nodo,i) => {
    const css = getComputedStyle(nodos[i]);
    nodo.setAttribute("style",propiedades.map(p => `${p}:${css.getPropertyValue(p)}`).join(";"));
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}">
    <foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="background:${fondo};width:${ancho}px;height:${alto}px">
      <style>${fuente}</style>${new XMLSerializer().serializeToString(copia)}
    </div></foreignObject></svg>`;
  // La URL de datos permite rasterizar el foreignObject sin contaminar el lienzo.
  const imagen = new Image();
  imagen.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await imagen.decode();
  signal.throwIfAborted();
  const escala = Math.min(2,16384 / ancho,16384 / alto,Math.sqrt(16_000_000 / (ancho * alto)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1,Math.floor(ancho * escala));
  canvas.height = Math.max(1,Math.floor(alto * escala));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(imagen,0,0,canvas.width,canvas.height);
  try {
    return await new Promise((resolve,reject) => canvas.toBlob(png =>
      png ? resolve(png) : reject(new Error("No se pudo capturar el pedido")), "image/png"));
  } finally {
    canvas.width = canvas.height = 0;
  }
}
