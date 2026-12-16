// Corre las pruebas de situaciones con la IA de verdad (necesita ANTHROPIC_API_KEY en el entorno).
// Uso: node evals/correr.cjs [id-escenario ...]
const path = require("node:path");
const raiz = path.resolve(__dirname, "..");
const cargar = require("jiti")(__filename, {
  alias: { "server-only": path.join(raiz, "tests/vacio.ts"), "@/": path.join(raiz, "src") + "/" },
});
cargar("./correr.ts")
  .correr(process.argv.slice(2))
  .then((archivo) => console.log("Reporte:", archivo))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
