// Las herramientas de mentira para las pruebas de situaciones (calcular sí corre de verdad).
// Cada llamada queda en la traza. Uso:
//   node evals/herramienta.cjs <variante> <escenario> <herramienta> '<json de args>'
//   node evals/herramienta.cjs <variante> <escenario> <herramienta> -      (los args por la entrada)
//   node evals/herramienta.cjs <variante> <escenario> __respuesta__ -     (la respuesta final por la entrada)
// Carpeta de salida: EVALS_SALIDA (si no, evals/salida).
const path = require("node:path");
const fs = require("node:fs");
const raiz = path.resolve(__dirname, "..");
const cargar = require("jiti")(__filename, {
  alias: { "server-only": path.join(raiz, "tests/vacio.ts"), "@/": path.join(raiz, "src") + "/" },
});
const { ESCENARIOS } = cargar("./escenarios.ts");
const { resultadoDe } = cargar("./simulador.ts");
const { envolverDatos } = cargar("../src/lib/herramientas/ciclo.ts");

const [variante, id, herramienta, crudo] = process.argv.slice(2);
const esc = ESCENARIOS.find((e) => e.id === id);
if (!variante || !esc || !herramienta) {
  console.error("Uso: node evals/herramienta.cjs <variante> <escenario> <herramienta> '<json>'. Escenarios: " + ESCENARIOS.map((e) => e.id).join(", "));
  process.exit(1);
}
const entrada = crudo === "-" || crudo === undefined ? fs.readFileSync(0, "utf8") : crudo;
const carpeta = path.join(path.resolve(process.env.EVALS_SALIDA || path.join(raiz, "evals/salida")), "trazas", variante);
fs.mkdirSync(carpeta, { recursive: true });

if (herramienta === "__respuesta__") {
  fs.writeFileSync(path.join(carpeta, `${id}.respuesta.txt`), entrada.trim() + "\n");
  console.log("Respuesta guardada.");
  process.exit(0);
}

let args = {};
try {
  args = entrada.trim() ? JSON.parse(entrada) : {};
} catch {
  console.log(JSON.stringify({ INVALID_JSON: entrada.slice(0, 200) }));
  process.exit(0);
}

const r = resultadoDe(esc, herramienta, args);
const salida = r ? envolverDatos(r.fuente, r.texto) : `La herramienta ${herramienta} no está disponible en este chat.`;
fs.appendFileSync(path.join(carpeta, `${id}.jsonl`), JSON.stringify({ herramienta, args }) + "\n");
console.log(salida);
