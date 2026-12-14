// Recorte de fundo com o modelo ormbg (Apache-2.0) no onnxruntime-web (MIT), fora da thread da tela.
import * as ort from "onnxruntime-web/webgpu";

const LADO = 1024;
// Revisão fixa: o arquivo não muda por baixo do site.
const MODELO =
  "https://huggingface.co/onnx-community/ormbg-ONNX/resolve/034e2d884afbab897e10e78fc5bb566b29533fd6/onnx/model_fp16.onnx";
const CACHE = "recorte-ormbg-v1";

ort.env.wasm.numThreads = 1; // sem isolamento de origem não há threads

/** O modelo é fp16: a placa de vídeo só serve se aceitar números de 16 bits. */
async function temPlaca() {
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
  const adaptador = await gpu?.requestAdapter().catch(() => null);
  return adaptador?.features.has("shader-f16") ?? false;
}

async function criarSessao(bytes: ArrayBuffer) {
  if (await temPlaca()) {
    try {
      return await ort.InferenceSession.create(bytes, { executionProviders: ["webgpu"] });
    } catch (erro) {
      console.warn("Recorte: a placa de vídeo falhou, usando o processador.", erro);
    }
  }
  return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
}

let sessao: Promise<ort.InferenceSession> | null = null;

async function baixarModelo(): Promise<ArrayBuffer> {
  // O cache pode não existir (aba anônima) ou estar cheio: aí só baixa de novo da próxima vez.
  const cache = await caches.open(CACHE).catch(() => null);
  const guardado = await cache?.match(MODELO);
  if (guardado) return guardado.arrayBuffer();
  const resposta = await fetch(MODELO);
  if (!resposta.ok) throw new Error(`Não baixou o modelo (HTTP ${resposta.status})`);
  await cache?.put(MODELO, resposta.clone()).catch(() => {});
  return resposta.arrayBuffer();
}

function abrirSessao() {
  sessao ??= baixarModelo()
    .then(criarSessao)
    .catch((erro) => {
      sessao = null; // deixa tentar de novo na próxima foto
      throw erro;
    });
  return sessao;
}

/** Recebe os pixels RGBA em 1024x1024 e devolve a máscara (0 a 255) no mesmo tamanho. */
self.onmessage = async (e: MessageEvent<{ id: number; rgba: Uint8ClampedArray }>) => {
  const { id, rgba } = e.data;
  try {
    const s = await abrirSessao();
    const n = LADO * LADO;
    const entrada = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      entrada[i] = rgba[i * 4] / 255;
      entrada[n + i] = rgba[i * 4 + 1] / 255;
      entrada[2 * n + i] = rgba[i * 4 + 2] / 255;
    }
    const saida = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", entrada, [1, 3, LADO, LADO]) });
    const valores = saida[s.outputNames[0]].data as ArrayLike<number>;
    const mascara = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) mascara[i] = valores[i] * 255;
    self.postMessage({ id, mascara }, { transfer: [mascara.buffer] });
  } catch (erro) {
    self.postMessage({ id, erro: erro instanceof Error ? erro.message : String(erro) });
  }
};
