// Opens the graphics processor, or says in plain words why it cannot.

export async function openDevice() {
  if (!isSecureContext) throw new Error('WebGPU only works on a secure page. Open this one over https or from localhost.');
  if (!navigator.gpu) throw new Error('This browser does not offer WebGPU, which this page needs.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('This browser offers WebGPU but found no graphics processor that it can use.');
  return adapter.requestDevice();
}
