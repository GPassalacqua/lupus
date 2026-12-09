const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { registraEventiLupus, gestisciUscitaLupus } = require("./lupus_server");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));
const utentiConnessi = new Map();

function aggiornaListaStanza(stanza) {
    const presenti = [];
    for (const u of utentiConnessi.values()) {
        if (u.stanza === stanza) presenti.push({ id: u.id, nome: u.nome, lingua: u.lingua });
    }
    io.to(stanza).emit("utenti_stanza", presenti);
}

io.on("connection", (socket) => {
    registraEventiLupus(io, socket, utentiConnessi);

    socket.on("registra_e_entra", ({ nome, lingua, stanza }) => {
        const nomeOk = (nome || "Ospite").trim().slice(0, 18);
        const stanzaOk = stanza || "Lupus - Piazza Centrale";
        socket.join(stanzaOk);
        utentiConnessi.set(socket.id, { id: socket.id, nome: nomeOk, lingua: lingua || "it", stanza: stanzaOk, isBot: false });
        aggiornaListaStanza(stanzaOk);
        io.to(stanzaOk).emit("avviso_stanza", nomeOk + " e entrato nella citta.");
    });

    socket.on("lupus_riempi_bot", () => {
        const u = utentiConnessi.get(socket.id);
        if (!u) return;
        const stanza = u.stanza;
        let cont = 1;
        for (const item of utentiConnessi.values()) {
            if (item.stanza === stanza) cont++;
        }
        while (cont <= 8) {
            const botId = "bot_" + stanza + "_" + cont + "_" + Date.now();
            utentiConnessi.set(botId, { id: botId, nome: "Cittadino_" + cont, lingua: "it", stanza: stanza, isBot: true });
            cont++;
        }
        aggiornaListaStanza(stanza);
        io.to(stanza).emit("avviso_stanza", "Aggiunti cittadini Bot per completare il villaggio.");
    });

    socket.on("disconnect", () => {
        const u = utentiConnessi.get(socket.id);
        if (u) {
            gestisciUscitaLupus(io, socket.id, u.stanza);
            utentiConnessi.delete(socket.id);
            aggiornaListaStanza(u.stanza);
        }
    });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log("Server Lupus attivo su porta " + PORT));
