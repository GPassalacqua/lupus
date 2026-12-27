/* Percorso: G:\MieiGiochi\lupus\server.js */
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const {
  registraEventiLupus,
  gestisciUscitaLupus,
  instradaMessaggioLupus
} = require("./lupus_server");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.static(__dirname));

const utentiConnessi = new Map();
const stanzeAttive = new Map();
stanzeAttive.set("Generale", { password: null, ordine: null });

function aggiornaListaStanza(stanza) {
  if (!stanza) return;
  const presenti = [];
  for (const u of utentiConnessi.values()) {
    if (u.stanza === stanza) {
      presenti.push({ id: u.id, nome: u.nome, lingua: u.lingua, avatar: u.avatar || "" });
    }
  }
  io.to(stanza).emit("utenti_stanza", presenti);
}

app.get("/api/stanze", (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const elenco = [];
  for (const [nomeStanza, info] of stanzeAttive.entries()) {
    if (nomeStanza === "Generale") continue;
    let count = 0;
    for (const u of utentiConnessi.values()) {
      if (u.stanza === nomeStanza && !u.isBot) count++;
    }
    elenco.push({ nome: nomeStanza, giocatori: count, protetta: Boolean(info.password) });
  }
  res.json(elenco);
});

io.on("connection", (socket) => {
  registraEventiLupus(io, socket, utentiConnessi, aggiornaListaStanza);

  socket.on("cambia_lingua", (nuovaLingua) => {
    const u = utentiConnessi.get(socket.id);
    if (u && nuovaLingua) {
      u.lingua = String(nuovaLingua).trim().toLowerCase();
    }
  });

  socket.on("registra_e_entra", ({ nome, lingua, avatar, stanza, password }) => {
    const nomeOk = (nome || "Ospite").trim().slice(0, 15);
    const linguaOk = (lingua || "it").toLowerCase();
    const stanzaOk = (stanza || "Generale").trim().slice(0, 25);

    if (!stanzeAttive.has(stanzaOk)) {
      stanzeAttive.set(stanzaOk, { password: password || null, ordine: null });
    }

    for (const [oldId, oldUser] of utentiConnessi.entries()) {
      if (!oldUser.isBot && oldId !== socket.id && oldUser.nome.toLowerCase() === nomeOk.toLowerCase()) {
        utentiConnessi.delete(oldId);
      }
    }

    socket.rooms.forEach((r) => { if (r !== socket.id) socket.leave(r); });
    utentiConnessi.set(socket.id, {
      id: socket.id,
      nome: nomeOk,
      lingua: linguaOk,
      avatar: avatar || "",
      stanza: stanzaOk,
      isBot: false
    });
    socket.join(stanzaOk);

    socket.emit("ingresso_confermato", {
      nome: nomeOk,
      userPass: "",
      lingua: linguaOk,
      avatar: avatar || "",
      stanza: stanzaOk
    });

    const infoStanza = stanzeAttive.get(stanzaOk);
    if (infoStanza && infoStanza.ordine) {
      socket.emit("ordine_stanza", infoStanza.ordine);
    }

    aggiornaListaStanza(stanzaOk);
    io.to(stanzaOk).emit("avviso_stanza", nomeOk + " e entrato nella citta.");
  });

  socket.on("imposta_ordine", (testoOrdine) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const infoStanza = stanzeAttive.get(u.stanza);
    if (!infoStanza) return;
    infoStanza.ordine = testoOrdine ? (u.nome + ": " + testoOrdine) : null;
    io.to(u.stanza).emit("ordine_stanza", infoStanza.ordine);
  });

  socket.on("messaggio_universale", (pacchetto) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    pacchetto.mittente = `${u.avatar || ""} ${u.nome}`.trim();
    if (instradaMessaggioLupus(io, socket, u.stanza, pacchetto)) return;
    socket.to(u.stanza).emit("nuovo_messaggio", pacchetto);
  });

  socket.on("disconnect", () => {
    const u = utentiConnessi.get(socket.id);
    if (u) {
      gestisciUscitaLupus(io, socket.id, u.stanza);
      const st = u.stanza;
      utentiConnessi.delete(socket.id);
      aggiornaListaStanza(st);
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log("Server Lupus attivo su porta " + PORT));
