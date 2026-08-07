// Import estático del binario wasm: en el runtime de producción no se permite
// compilar WebAssembly desde bytes obtenidos en tiempo de ejecución.
import wasmModule from "@resvg/resvg-wasm/index_bg.wasm";
export default wasmModule as unknown as WebAssembly.Module;
