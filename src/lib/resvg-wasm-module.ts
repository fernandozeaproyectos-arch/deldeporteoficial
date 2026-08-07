// Import estático del binario wasm: el runtime de producción no permite
// compilar WebAssembly desde bytes descargados en caliente.
import wasmModule from "./resvg.wasm";

export default wasmModule as unknown as WebAssembly.Module;
