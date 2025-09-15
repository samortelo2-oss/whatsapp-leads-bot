// app.js
import express from "express";
import bodyParser from "body-parser";
import fetch from "node-fetch";
import { google } from "googleapis";

const app = express();
app.use(bodyParser.json());

// ==========================
// CONFIGURACIÓN
// ==========================
const VERIFY_TOKEN = "my_verify_token"; // el que configures en Meta
const WHATSAPP_TOKEN = "EAAkips2cdb8BPQ9e66AlpJehtfiBUBJeB8ynwiWD6O8L0fER98VyuoGA9AJ0ZBP4j8itqFRd5WZBVincutYu3e1TCtc3Mo0rXDdEBo9YU3Y3zQ1QmRwK9DfZB17UdFiHJPesLAo1ZBWnlzDOzzERm6RxziDz653cRM7rGQShkv61JZBNzdwZAjHBVItsZC6pN0HcfDCDY5UIckqEqBfkwAJbDc1HlZAmqgMOpuXwZBaAtUcdVQwZDZD";
const PHONE_NUMBER_ID = "TU_PHONE_NUMBER_ID"; // lo sacas del dashboard de WhatsApp Cloud API
const SHEET_ID = "17tRSNgVD-yL6ISEsPSC4Seb6DUmhyLtI_QKuYbzfQTQ";

// Autenticación Google Sheets
const auth = new google.auth.GoogleAuth({
  keyFile: "credentials.json", // tu JSON de credenciales de Google Cloud
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});
const sheets = google.sheets({ version: "v4", auth });

// ==========================
// WEBHOOK GET (verificación)
// ==========================
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode && token === VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// ==========================
// WEBHOOK POST (mensajes)
// ==========================
app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const message = changes?.value?.messages?.[0];

    if (message) {
      const from = message.from; // número del cliente
      const text = message.text?.body || "Sin mensaje";
      
      console.log(`Nuevo lead: ${from} - ${text}`);

      // Guardar en Google Sheets
      await sheets.spreadsheets.values.append({
        spreadsheetId: SHEET_ID,
        range: "Leads!A:C",
        valueInputOption: "RAW",
        requestBody: {
          values: [[new Date().toISOString(), from, text]]
        }
      });

      // Responder al cliente
      await fetch(`https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${WHATSAPP_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: from,
          text: { body: "✅ Gracias por contactarnos, tu información ha sido registrada." }
        })
      });
    }
    res.sendStatus(200);
  } catch (err) {
    console.error("Error en webhook:", err);
    res.sendStatus(500);
  }
});

// ==========================
// START SERVER
// ==========================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Bot activo en puerto ${PORT}`));
