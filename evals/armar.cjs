// Escribe las instrucciones y herramientas reales del chat (capa 1 sola y capa 1 + capa 2) en una
// carpeta, para correr las pruebas de situaciones. Uso: node evals/armar.cjs <carpeta-de-salida>
const path = require("node:path");
const fs = require("node:fs");
const raiz = path.resolve(__dirname, "..");
const cargar = require("jiti")(__filename, {
  alias: { "server-only": path.join(raiz, "tests/vacio.ts"), "@/": path.join(raiz, "src") + "/" },
});
const { armarInstrucciones, herramientasDelChat } = cargar("./instrucciones.ts");
const salida = path.resolve(process.argv[2] || path.join(raiz, "evals/salida"));
fs.mkdirSync(salida, { recursive: true });
for (const capa2 of [false, true]) {
  const nombre = capa2 ? "capa1+capa2" : "capa1";
  const system = armarInstrucciones({ capa2, aprendidos: capa2 ? ["La doctora prefiere no agendar extracciones los sábados"] : [] });
  const herramientas = herramientasDelChat({ capa2 });
  fs.writeFileSync(path.join(salida, `instrucciones-${nombre}.txt`), system.join("\n\n=== (siguiente bloque de instrucciones) ===\n\n"));
  fs.writeFileSync(path.join(salida, `herramientas-${nombre}.json`), JSON.stringify(herramientas, null, 2));
  console.log(nombre, "→", system.map((s) => s.length).join(" + "), "caracteres;", herramientas.length, "herramientas");
}
