import { permanentRedirect } from "next/navigation";

/** /cuando-sale ya es parte de Precios: quien llegue aquí (enlaces viejos) va a /precios#cuando-sale. */
export default function CuandoSale() {
  permanentRedirect("/precios#cuando-sale");
}
