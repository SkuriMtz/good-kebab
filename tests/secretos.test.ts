import { describe, expect, it } from "vitest";
import { OCULTO, taparEnDato, taparSecretos } from "@/lib/secretos";

describe("tapar secretos antes de la IA", () => {
  it("códigos de verificación, en español y en inglés", () => {
    expect(taparSecretos("Tu código de verificación es 482913. Vence en 10 minutos.")).toBe(`Tu código de verificación es ${OCULTO}. Vence en 10 minutos.`);
    expect(taparSecretos("Tu código de WhatsApp: 123-456")).toBe(`Tu código de WhatsApp: ${OCULTO}`);
    expect(taparSecretos("482913 es tu código de Facebook")).toBe(`${OCULTO} es tu código de Facebook`);
    expect(taparSecretos("Usa 5521 para iniciar sesión")).toBe(`Usa ${OCULTO} para iniciar sesión`);
    expect(taparSecretos("Your OTP is 482913, valid 10 minutes")).toBe(`Your OTP is ${OCULTO}, valid 10 minutes`);
    expect(taparSecretos("Clave de acceso 4821")).toBe(`Clave de acceso ${OCULTO}`);
  });

  it("contraseñas, NIP, CVV y llaves de apps", () => {
    expect(taparSecretos("Tu contraseña es hunter2!")).toBe(`Tu contraseña es ${OCULTO}`);
    expect(taparSecretos("NIP: 4821, CVV: 123")).toBe(`NIP: ${OCULTO}, CVV: ${OCULTO}`);
    expect(taparSecretos("password = abc12345")).toBe(`password = ${OCULTO}`);
    expect(taparSecretos("llave sk-ant-api03-abcdefghijklmnopqrstuvwx fin")).toBe(`llave ${OCULTO} fin`);
    expect(taparSecretos("stripe sk_live_51Habcdefghijklmnop")).toBe(`stripe ${OCULTO}`);
    expect(taparSecretos("MP APP_USR-1234567890123456-120914-abcdef1234567890abcdef-123456789")).toBe(`MP ${OCULTO}`);
    expect(taparSecretos("bot 1234567890:AAHabcdefghijklmnopqrstuvwxyz0123456")).toBe(`bot ${OCULTO}`);
    expect(taparSecretos("a\n-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----\nb")).toBe(`a\n${OCULTO}\nb`);
  });

  it("tarjetas (Luhn), pero no CLABE, teléfonos ni pedidos", () => {
    expect(taparSecretos("tarjeta 4111 1111 1111 1111 vence 12/28")).toBe(`tarjeta ${OCULTO} vence 12/28`);
    expect(taparSecretos("Amex 3782-822463-10005")).toBe(`Amex ${OCULTO}`);
    const normales = [
      "CLABE 002180700123456789 a nombre de Clínica Sonrisa",
      "Llámame al +52 1 55 1234 5678",
      "Pedido 1234567812345678 enviado",
      "Tu cita es el 12/03/2026 a las 10:30",
      "Código postal 06700, CDMX",
      "Hace 24 grados y la limpieza cuesta $650",
      "La contraseña se cambia en Ajustes",
    ];
    for (const t of normales) expect(taparSecretos(t)).toBe(t);
  });

  it("en todos los textos de un dato", () => {
    expect(taparEnDato({ de: "Banco", asunto: "Tu NIP: 1234", lista: ["Tu código de seguridad es 998877"], n: 5 })).toEqual({
      de: "Banco",
      asunto: `Tu NIP: ${OCULTO}`,
      lista: [`Tu código de seguridad es ${OCULTO}`],
      n: 5,
    });
  });
});
