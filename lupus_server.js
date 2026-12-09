/* lupus_server.js - Parte 1: Logica ruoli, stato partita e timer */
const partiteLupus = new Map();

function calcolaRuoli(numeroGiocatori) {

  const numLupi = Math.max(1, Math.floor(numeroGiocatori / 4));
  const numVeggenti = numeroGiocatori >= 10 ? 2 : 1;
  const numGuardie = numeroGiocatori >= 10 ? 2 : 1;
  const numMedium = numeroGiocatori >= 12 ? 1 : 0;
  const numCacciatori = numeroGiocatori >= 15 ? 1 : 0;

  const listaRuoli = [];
  for (let i = 0; i < numLupi; i++) listaRuoli.push("Lupo");
  for (let i = 0; i < numVeggenti; i++) listaRuoli.push("Veggente");
  for (let i = 0; i < numGuardie; i++) listaRuoli.push("Guardia");
  for (let i = 0; i < numMedium; i++) listaRuoli.push("Medium");
  for (let i = 0; i < numCacciatori; i++) listaRuoli.push("Cacciatore");

  while (listaRuoli.length < numeroGiocatori) {
    listaRuoli.push("Contadino");
  }
  return listaRuoli.sort(() => Math.random() - 0.5);
}

function inviaStatoPubblico(io, stanza, partita) {
  const conteggioVoti = {};
  if (partita.fase === "Giorno" && partita.votiGiorno) {
    for (const targetId of partita.votiGiorno.values()) {
      conteggioVoti[targetId] = (conteggioVoti[targetId] || 0) + 1;
    }
  }

  partita.giocatori.forEach((destinatario) => {
    if (destinatario.isBot) return;
    const ioSonoLupo = destinatario.ruolo === "Lupo";
    const lista = partita.giocatori.map((g) => ({
      id: g.id,
      nome: g.nome,
      vivo: g.vivo,
      casaIndex: g.casaIndex || 0,
      isLupoVisibile: !partita.attiva || (ioSonoLupo && g.ruolo === "Lupo"),
      ruoloRivelato: (!g.vivo || !partita.attiva) ? g.ruolo : null,
      voti: conteggioVoti[g.id] || 0
    }));

    io.to(destinatario.id).emit("lupus_stato", {
      attiva: partita.attiva,
      fase: partita.fase,
      giorno: partita.giorno,
      secondiRimasti: partita.secondiRimasti,
      giocatori: lista,
      mioRuolo: destinatario.ruolo,
      bruciatoUltimo: partita.bruciatoUltimo || null,
      vincitore: partita.vincitore || null
    });
  });
}

function controllaVittoria(partita) {
  const vivi = partita.giocatori.filter((g) => g.vivo);
  const lupiVivi = vivi.filter((g) => g.ruolo === "Lupo").length;
  const umaniVivi = vivi.length - lupiVivi;
  if (lupiVivi === 0) return "Contadini";
  if (lupiVivi >= umaniVivi) return "Lupi";
  return null;
}

function fermaTimer(partita) {
  if (partita.timer) {
    clearInterval(partita.timer);
    partita.timer = null;
  }
}
/* lupus_server.js - Parte 2: Fasi Notte / Giorno e risoluzione turni */
function avviaTimerFase(io, stanza, partita) {
  fermaTimer(partita);
  partita.timer = setInterval(() => {
    partita.secondiRimasti--;
    if (partita.secondiRimasti <= 0) {
      fermaTimer(partita);
      if (partita.fase === "Notte") {
        risolviNotte(io, stanza, partita);
      } else if (partita.fase === "Giorno") {
        risolviGiorno(io, stanza, partita);
      }
    } else {
      io.to(stanza).emit("lupus_tick", partita.secondiRimasti);
    }
  }, 1000);
}

function passaANotte(io, stanza, partita) {
  partita.fase = "Notte";
  partita.secondiRimasti = 180; // era 40 (3 minuti per testare con calma)
  partita.azioniNotte = { bersaglioLupo: null, protettoGuardia: null, veggenteHaAgito: false };
  io.to(stanza).emit("avviso_stanza", "Scende la NOTTE (Giorno " + partita.giorno + "). I ruoli speciali agiscono in segreto...");
  inviaStatoPubblico(io, stanza, partita);
  avviaTimerFase(io, stanza, partita);
}

function risolviNotte(io, stanza, partita) {
  const vittimaId = partita.azioniNotte.bersaglioLupo;
  const protettoId = partita.azioniNotte.protettoGuardia;
  let testoAlba = "Sorge il sole: nessuno e morto questa notte.";

  if (vittimaId && vittimaId !== protettoId) {
    const vittima = partita.giocatori.find((g) => g.id === vittimaId && g.vivo);
    if (vittima) {
      vittima.vivo = false;
      testoAlba = "Alba tragica! I Lupi hanno sbranato " + vittima.nome + " (" + vittima.ruolo + ").";
    }
  } else if (vittimaId && vittimaId === protettoId) {
    testoAlba = "I Lupi hanno attaccato, ma la Guardia ha salvato la vittima!";
  }

  io.to(stanza).emit("avviso_stanza", testoAlba);
  const win = controllaVittoria(partita);
  if (win) {
    partita.attiva = false;
    partita.vincitore = win;
    io.to(stanza).emit("avviso_stanza", "PARTITA TERMINATA! Vincono i " + win + "!");
    inviaStatoPubblico(io, stanza, partita);
    return;
  }

  partita.fase = "Giorno";
  partita.secondiRimasti = 300; // era 60 (3 minuti per testare con calma)
  partita.votiGiorno = new Map();
  io.to(stanza).emit("avviso_stanza", "E GIORNO! Discutete in chat e votate chi mandare al rogo.");
  inviaStatoPubblico(io, stanza, partita);
  avviaTimerFase(io, stanza, partita);
}

function risolviGiorno(io, stanza, partita) {
  const conteggio = new Map();
  for (const targetId of partita.votiGiorno.values()) {
    conteggio.set(targetId, (conteggio.get(targetId) || 0) + 1);
  }
  let maxVoti = 0;
  let condannatoId = null;
  let pareggio = false;
  for (const [id, voti] of conteggio.entries()) {
    if (voti > maxVoti) { maxVoti = voti; condannatoId = id; pareggio = false; }
    else if (voti === maxVoti) { pareggio = true; }
  }

  if (condannatoId && !pareggio) {
    const condannato = partita.giocatori.find((g) => g.id === condannatoId && g.vivo);
    if (condannato) {
      condannato.vivo = false;
      partita.bruciatoUltimo = { id: condannato.id, nome: condannato.nome, ora: Date.now() };
      io.to(stanza).emit("avviso_stanza", "Il villaggio ha deciso: " + condannato.nome + " (" + condannato.ruolo + ") finisce al rogo!");
    }
  } else {
    io.to(stanza).emit("avviso_stanza", "Nessun accordo al villaggio: nessuno viene mandato al rogo oggi.");
  }

  const win = controllaVittoria(partita);
  if (win) {
    partita.attiva = false;
    partita.vincitore = win;
    io.to(stanza).emit("avviso_stanza", "PARTITA TERMINATA! Vincono i " + win + "!");
    inviaStatoPubblico(io, stanza, partita);
    return;
  }

  partita.giorno++;
  passaANotte(io, stanza, partita);
}
/* lupus_server.js - Parte 3: Eventi Socket e gestione giocatori */
function registraEventiLupus(io, socket, utentiConnessi) {
  socket.on("lupus_avvia", () => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const stanza = u.stanza;
    if (!stanza.toLowerCase().startsWith("lupus")) {
      socket.emit("errore_chat", "Entra nella stanza Lupus (o crea un tavolo Lupus) per avviare una partita!");
      return;
    }
    const attuale = partiteLupus.get(stanza);
    if (attuale && attuale.attiva) return;

    const presenti = new Array();
    for (const item of utentiConnessi.values()) {
      if (item.stanza === stanza) presenti.push(item);
    }
    if (presenti.length < 4) {
      socket.emit("errore_chat", "Servono almeno 4 giocatori (o Bot) per iniziare Lupus!");
      return;
    }

    const ruoli = calcolaRuoli(presenti.length);
    const giocatori = presenti.map((p, idx) => ({
      id: p.id,
      nome: p.nome,
      ruolo: ruoli.at(idx),
      vivo: true,
      isBot: !!p.isBot,
      casaIndex: idx
    }));

    const partita = {
      attiva: true,
      fase: "Notte",
      giorno: 1,
      secondiRimasti: 40,
      giocatori,
      azioniNotte: {},
      votiGiorno: new Map(),
      timer: null,
      vincitore: null
    };
    partiteLupus.set(stanza, partita);

    giocatori.forEach((g) => {
      io.to(g.id).emit("lupus_tuo_ruolo", g.ruolo);
    });
    passaANotte(io, stanza, partita);
  });

  socket.on("lupus_forza_fase", () => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const partita = partiteLupus.get(u.stanza);
    if (!partita || !partita.attiva) return;

    const vivi = partita.giocatori.filter((g) => g.vivo);
    if (partita.fase === "Notte") {
      if (!partita.azioniNotte.bersaglioLupo) {
        const bersagli = vivi.filter((g) => g.ruolo !== "Lupo");
        if (bersagli.length > 0) {
          partita.azioniNotte.bersaglioLupo = bersagli[Math.floor(Math.random() * bersagli.length)].id;
        }
      }
      fermaTimer(partita);
      risolviNotte(io, u.stanza, partita);
    } else if (partita.fase === "Giorno") {
      vivi.forEach((g) => {
        if (g.isBot && !partita.votiGiorno.has(g.id)) {
          const altri = vivi.filter((t) => t.id !== g.id);
          if (altri.length > 0) {
            partita.votiGiorno.set(g.id, altri[Math.floor(Math.random() * altri.length)].id);
          }
        }
      });
      fermaTimer(partita);
      risolviGiorno(io, u.stanza, partita);
    }
  });

  socket.on("lupus_azione_notte", (targetId) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const partita = partiteLupus.get(u.stanza);
    if (!partita || !partita.attiva || partita.fase !== "Notte") return;

    const attore = partita.giocatori.find((g) => g.id === socket.id && g.vivo);
    const bersaglio = partita.giocatori.find((g) => g.id === targetId && g.vivo);
    if (!attore || !bersaglio) return;

    if (attore.ruolo === "Lupo") {
      partita.azioniNotte.bersaglioLupo = bersaglio.id;
      socket.emit("avviso_stanza", "Hai scelto di attaccare " + bersaglio.nome + ".");
    } else if (attore.ruolo === "Guardia") {
      partita.azioniNotte.protettoGuardia = bersaglio.id;
      socket.emit("avviso_stanza", "Stai proteggendo " + bersaglio.nome + " stanotte.");
    } else if (attore.ruolo === "Veggente" && !partita.azioniNotte.veggenteHaAgito) {
      partita.azioniNotte.veggenteHaAgito = true;
      const esito = bersaglio.ruolo === "Lupo" ? "E UN LUPO!" : "NON e un Lupo (" + bersaglio.ruolo + ").";
      socket.emit("avviso_stanza", "Visione del Veggente su " + bersaglio.nome + ": " + esito);
    }
  });

  socket.on("lupus_vota_giorno", (targetId) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const partita = partiteLupus.get(u.stanza);
    if (!partita || !partita.attiva || partita.fase !== "Giorno") return;

    const votante = partita.giocatori.find((g) => g.id === socket.id && g.vivo);
    const bersaglio = partita.giocatori.find((g) => g.id === targetId && g.vivo);
    if (!votante || !bersaglio) return;

    partita.votiGiorno.set(socket.id, bersaglio.id);
    io.to(u.stanza).emit("avviso_stanza", votante.nome + " ha votato contro " + bersaglio.nome + ".");

    const vivi = partita.giocatori.filter((g) => g.vivo);
    if (partita.votiGiorno.size >= vivi.length) {
      fermaTimer(partita);
      io.to(u.stanza).emit("avviso_stanza", "Tutti i giocatori vivi hanno votato! Il giorno si chiude subito.");
      risolviGiorno(io, u.stanza, partita);
    } else {
      inviaStatoPubblico(io, u.stanza, partita);
    }
  });

  socket.on("lupus_riempi_bot", () => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const stanza = u.stanza;
    let conteggio = 0;
    for (const item of utentiConnessi.values()) {
      if (item.stanza === stanza) conteggio++;
    }
    let num = conteggio + 1;
    while (conteggio < 30) {
      const botId = "bot_" + num + "_" + Date.now();
      utentiConnessi.set(botId, {
        id: botId,
        nome: "Cittadino_" + num,
        stanza: stanza,
        lingua: "it",
        isBot: true
      });
      conteggio++;
      num++;
    }
    io.to(stanza).emit("avviso_stanza", "Citta completata con 30 abitanti pronta per il via!");
  });
}


function gestisciUscitaLupus(io, socketId, stanza) {
  const partita = partiteLupus.get(stanza);
  if (!partita || !partita.attiva) return;
  const g = partita.giocatori.find((x) => x.id === socketId && x.vivo);
  if (g) {
    g.vivo = false;
    io.to(stanza).emit("avviso_stanza", g.nome + " (" + g.ruolo + ") ha abbandonato la partita.");
    const win = controllaVittoria(partita);
    if (win) {
      fermaTimer(partita);
      partita.attiva = false;
      partita.vincitore = win;
      io.to(stanza).emit("avviso_stanza", "PARTITA TERMINATA! Vincono i " + win + "!");
    }
    inviaStatoPubblico(io, stanza, partita);
  }
}

function instradaMessaggioLupus(io, socket, stanza, pacchetto) {
  const partita = partiteLupus.get(stanza);
  if (!partita || !partita.attiva) return false;

  const mittente = partita.giocatori.find((g) => g.id === socket.id);
  if (!mittente) {
    socket.emit("errore_chat", "Partita in corso: attendi la fine per scrivere in questa stanza.");
    return true;
  }

  // 1. Giocatore eliminato -> Chat Spettri (solo tra morti)
  if (!mittente.vivo) {
    pacchetto.mittente = "[SPETTRO] " + pacchetto.mittente;
    partita.giocatori.forEach((g) => {
      if (!g.vivo && g.id !== socket.id) {
        io.to(g.id).emit("nuovo_messaggio", pacchetto);
      }
    });
    return true;
  }

  // 2. Giocatore vivo di NOTTE -> Solo i Lupi possono parlare tra loro
  if (partita.fase === "Notte") {
    if (mittente.ruolo !== "Lupo") {
      socket.emit("errore_chat", "E notte! I contadini dormono in silenzio fino all'alba.");
      return true;
    }
    pacchetto.mittente = "[LUPI] " + pacchetto.mittente;
    partita.giocatori.forEach((g) => {
      if (g.vivo && g.ruolo === "Lupo" && g.id !== socket.id) {
        io.to(g.id).emit("nuovo_messaggio", pacchetto);
      }
    });
    return true;
  }

  // 3. Giocatore vivo di GIORNO -> Tutti leggono normalmente
  return false;
}

function isPartitaLupusAttiva(stanza) {
  const partita = partiteLupus.get(stanza);
  return Boolean(partita && partita.attiva);
}

module.exports = { registraEventiLupus, gestisciUscitaLupus, instradaMessaggioLupus, isPartitaLupusAttiva };

