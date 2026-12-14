const LADO = 1024; // tamanho de entrada do modelo (ver recorte.worker.ts)
const LADO_MAX = 2000; // a foto é reduzida para 1600 depois; mais que isso só gasta memória no celular

type Resposta = { id: number; mascara?: Uint8ClampedArray; erro?: string };

let worker: Worker | null = null;
let proximo = 0;
const pendentes = new Map<number, { ok: (m: Uint8ClampedArray) => void; falha: (e: Error) => void }>();

function descartarWorker(erro: Error) {
  worker?.terminate();
  worker = null;
  pendentes.forEach((p) => p.falha(erro));
  pendentes.clear();
}

function pedirMascara(rgba: Uint8ClampedArray): Promise<Uint8ClampedArray> {
  if (!worker) {
    worker = new Worker(new URL("./recorte.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Resposta>) => {
      const p = pendentes.get(e.data.id);
      pendentes.delete(e.data.id);
      if (e.data.mascara) p?.ok(e.data.mascara);
      else p?.falha(new Error(e.data.erro));
    };
    worker.onerror = () => descartarWorker(new Error("O recorte parou no meio (pouca memória?)"));
  }
  const id = ++proximo;
  return new Promise((ok, falha) => {
    pendentes.set(id, { ok, falha });
    worker!.postMessage({ id, rgba }, [rgba.buffer]);
  });
}

function tela(largura: number, altura: number) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  return [canvas, canvas.getContext("2d", { willReadFrequently: true })!] as const;
}

/** Devolve um PNG da foto com o fundo transparente. */
export async function removerFundo(arquivo: Blob): Promise<Blob> {
  const foto = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO_MAX / Math.max(foto.width, foto.height));
  const largura = Math.round(foto.width * escala);
  const altura = Math.round(foto.height * escala);

  const [, pequeno] = tela(LADO, LADO);
  pequeno.drawImage(foto, 0, 0, LADO, LADO);
  const mascara = await pedirMascara(pequeno.getImageData(0, 0, LADO, LADO).data);

  // A máscara vira o canal de transparência e é esticada de volta para o tamanho da foto.
  const [canvasAlfa, alfa] = tela(LADO, LADO);
  const pixels = alfa.createImageData(LADO, LADO);
  for (let i = 0; i < mascara.length; i++) pixels.data[i * 4 + 3] = mascara[i];
  alfa.putImageData(pixels, 0, 0);

  const [saida, ctx] = tela(largura, altura);
  ctx.drawImage(foto, 0, 0, largura, altura);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(canvasAlfa, 0, 0, largura, altura);
  foto.close();

  return new Promise((ok, falha) =>
    saida.toBlob((b) => (b ? ok(b) : falha(new Error("Falha ao recortar a imagem"))), "image/png"),
  );
}
