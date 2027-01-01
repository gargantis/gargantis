// Opens the graphics processor and reads the shaders, or says in plain words why it
// cannot.

export async function openDevice() {
  if (!isSecureContext) throw new Error('WebGPU only works on a secure page. Open this one over https or from localhost.');
  if (!navigator.gpu) throw new Error('This browser does not offer WebGPU, which this page needs.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('This browser offers WebGPU but found no graphics processor that it can use.');
  return adapter.requestDevice();
}

/** The text at an address. Write one as new URL('./plant.wgsl', import.meta.url), name
 *  and all: in that form a bundler finds the file as well. */
export async function readText(address) {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`Could not load ${address} (${response.status}).`);
  return response.text();
}
