/* Percorso: G:\MieiGiochi\lupus\lupus_server.js - Parte 1 */
const partiteLupus = new Map();

function calcolaRuoli(numeroGiocatori) {
  const numLupi = Math.max(1, Math.floor(numeroGiocatori / 5));
  const numVeggenti = numeroGiocatori >= 10 ? 2 : 1;
  const numGuardie = numeroGiocatori >= 10 ? 2 : 1;
  const numMedium = numeroGiocatori >= 12 ? 1 : 0;
  const numCacciatori = numeroGiocatori >= 8 ? 1 : 0;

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
      cacciatoreAttivoId: partita.cacciatoreAttivoId || null,
      bruciatoUltimo: partita.bruciatoUltimo || null,
      colpitoCacciatore: partita.colpitoCacciatore || null,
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

function eseguiUnVotoBot(io, stanza, partita) {
  const vivi = partita.giocatori.filter((g) => g.vivo);
  const botSenzaVoto = vivi.filter((g) => g.isBot && !partita.votiGiorno.has(g.id));
  if (botSenzaVoto.length === 0) return;

  const bot = botSenzaVoto[0];
  const bersagli = vivi.filter((t) => t.id !== bot.id);
  if (bersagli.length === 0) return;

  const scelto = bersagli[Math.floor(Math.random() * bersagli.length)];
  partita.votiGiorno.set(bot.id, scelto.id);
  inviaStatoPubblico(io, stanza, partita);

  if (partita.votiGiorno.size >= vivi.length) {
    fermaTimer(partita);
    risolviGiorno(io, stanza, partita);
  }
}

function avviaTimerFase(io, stanza, partita) {
  fermaTimer(partita);
  partita.timer = setInterval(() => {
    partita.secondiRimasti--;

    if (partita.fase === "Notte" && partita.secondiRimasti === 37 && !partita.azioniNotte.bersaglioLupo) {
      const vivi = partita.giocatori.filter((g) => g.vivo);
      const lupiBot = vivi.filter((g) => g.isBot && g.ruolo === "Lupo");
      const prede = vivi.filter((g) => g.ruolo !== "Lupo");
      if (lupiBot.length > 0 && prede.length > 0) {
        partita.azioniNotte.bersaglioLupo = prede[Math.floor(Math.random() * prede.length)].id;
      }
    }

    if (partita.fase === "Giorno" && partita.secondiRimasti < 72) {
      eseguiUnVotoBot(io, stanza, partita);
    }

    if (partita.secondiRimasti <= 0) {
      fermaTimer(partita);
      if (partita.fase === "Notte") risolviNotte(io, stanza, partita);
      else if (partita.fase === "Giorno") risolviGiorno(io, stanza, partita);
      else if (partita.fase === "Rogo" || partita.fase === "Cacciatore_Rogo") {
        partita.cacciatoreAttivoId = null;
        avanzaDopoRogo(io, stanza, partita);
      }
    } else {
      io.to(stanza).emit("lupus_tick", partita.secondiRimasti);
    }
  }, 1000);
}

/* Percorso: G:\MieiGiochi\lupus\lupus_server.js - Parte 2 */
function passaANotte(io, stanza, partita) {
  partita.fase = "Notte";
  partita.secondiRimasti = 45;
  partita.cacciatoreAttivoId = null;
  partita.colpitoCacciatore = null;
  partita.azioniNotte = { bersaglioLupo: null, protettoGuardia: null, veggenteHaAgito: false };
  io.to(stanza).emit("avviso_stanza", "Scende la NOTTE (Giorno " + partita.giorno + "). I ruoli speciali agiscono...");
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
  partita.secondiRimasti = 75;
  partita.votiGiorno = new Map();
  io.to(stanza).emit("avviso_stanza", "E GIORNO! Discutete in chat e votate chi mandare al rogo.");
  inviaStatoPubblico(io, stanza, partita);
  avviaTimerFase(io, stanza, partita);
}

function avanzaDopoRogo(io, stanza, partita) {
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

function avviaFaseSpettacoloRogo(io, stanza, partita, secondi = 16) {
  partita.fase = "Rogo";
  partita.secondiRimasti = secondi;
  inviaStatoPubblico(io, stanza, partita);
  avviaTimerFase(io, stanza, partita);
}

function risolviGiorno(io, stanza, partita) {
  const conteggio = new Map();
  for (const targetId of partita.votiGiorno.values()) {
    conteggio.set(targetId, (conteggio.get(targetId) || 0) + 1);
  }
  let maxVoti = 0, condannatoId = null, pareggio = false;
  for (const [id, voti] of conteggio.entries()) {
    if (voti > maxVoti) { maxVoti = voti; condannatoId = id; pareggio = false; }
    else if (voti === maxVoti) { pareggio = true; }
  }

  if (condannatoId && !pareggio) {
    const condannato = partita.giocatori.find((g) => g.id === condannatoId && g.vivo);
    if (condannato) {
      condannato.vivo = false;
      partita.colpitoCacciatore = null;
      partita.bruciatoUltimo = {
        id: condannato.id,
        nome: condannato.nome,
        ruolo: condannato.ruolo,
        ora: Date.now()
      };
      io.to(stanza).emit("avviso_stanza", "ROGO! " + condannato.nome + " (" + condannato.ruolo + ") viene bruciato in piazza!");

      if (condannato.ruolo === "Cacciatore") {
        const vivi = partita.giocatori.filter((g) => g.vivo);
        if (condannato.isBot && vivi.length > 0) {
          const bersaglio = vivi[Math.floor(Math.random() * vivi.length)];
          bersaglio.vivo = false;
          partita.colpitoCacciatore = { id: bersaglio.id, nome: bersaglio.nome, ora: Date.now() };
          io.to(stanza).emit("avviso_stanza", "SPARO! Ultimo colpo del Cacciatore " + condannato.nome + ": colpisce " + bersaglio.nome + "!");
          avviaFaseSpettacoloRogo(io, stanza, partita, 16);
          return;
        } else if (!condannato.isBot && vivi.length > 0) {
          partita.fase = "Cacciatore_Rogo";
          partita.secondiRimasti = 18;
          partita.cacciatoreAttivoId = condannato.id;
          io.to(stanza).emit("avviso_stanza", condannato.nome + " era il CACCIATORE! Ha 18s per sparare l'ultimo colpo!");
          inviaStatoPubblico(io, stanza, partita);
          avviaTimerFase(io, stanza, partita);
          return;
        }
      }

      avviaFaseSpettacoloRogo(io, stanza, partita, 16);
      return;
    }
  } else {
    io.to(stanza).emit("avviso_stanza", "Nessun accordo al villaggio: nessuno finisce al rogo oggi.");
  }
  avanzaDopoRogo(io, stanza, partita);
}

function registraEventiLupus(io, socket, utentiConnessi, aggiornaUtentiStanza) {
  socket.on("lupus_avvia", () => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;

    const attuale = partiteLupus.get(u.stanza);
    if (attuale && attuale.attiva) {
      const umaniAncoraPresenti = attuale.giocatori.some(
        (g) => !g.isBot && utentiConnessi.has(g.id)
      );
      if (umaniAncoraPresenti) return;
      fermaTimer(attuale);
      partiteLupus.delete(u.stanza);
    }

    let presenti = Array.from(utentiConnessi.values()).filter((item) => item.stanza === u.stanza);
    if (presenti.length < 30) {
      let num = presenti.length + 1;
      while (presenti.length < 30) {
        const botId = "bot_" + num + "_" + Date.now();
        const nuovoBot = { id: botId, nome: "Abitante " + num, stanza: u.stanza, lingua: "it", isBot: true };
        utentiConnessi.set(botId, nuovoBot);
        presenti.push(nuovoBot);
        num++;
      }
      if (typeof aggiornaUtentiStanza === "function") aggiornaUtentiStanza(u.stanza);
    }

    const ruoli = calcolaRuoli(presenti.length);
    const giocatori = presenti.map((p, idx) => ({
      id: p.id, nome: p.nome, ruolo: ruoli.at(idx), vivo: true, isBot: !!p.isBot, casaIndex: idx
    }));

    const partita = {
      attiva: true, fase: "Notte", giorno: 1, secondiRimasti: 45,
      giocatori, azioniNotte: {}, votiGiorno: new Map(), timer: null, vincitore: null
    };
    partiteLupus.set(u.stanza, partita);
    giocatori.forEach((g) => io.to(g.id).emit("lupus_tuo_ruolo", g.ruolo));
    passaANotte(io, u.stanza, partita);
  });

  socket.on("lupus_azione_notte", (targetId) => {
    const u = utentiConnessi.get(socket.id);
    const partita = u ? partiteLupus.get(u.stanza) : null;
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
      socket.emit("avviso_stanza", "Visione su " + bersaglio.nome + ": " + esito);
    }
  });

  socket.on("lupus_vota_giorno", (targetId) => {
    const u = utentiConnessi.get(socket.id);
    const partita = u ? partiteLupus.get(u.stanza) : null;
    if (!partita || !partita.attiva || partita.fase !== "Giorno") return;
    const votante = partita.giocatori.find((g) => g.id === socket.id && g.vivo);
    const bersaglio = partita.giocatori.find((g) => g.id === targetId && g.vivo);
    if (!votante || !bersaglio) return;

    partita.votiGiorno.set(socket.id, bersaglio.id);
    io.to(u.stanza).emit("avviso_stanza", votante.nome + " ha votato contro " + bersaglio.nome + ".");
    const vivi = partita.giocatori.filter((g) => g.vivo);
    if (partita.votiGiorno.size >= vivi.length) {
      fermaTimer(partita);
      risolviGiorno(io, u.stanza, partita);
    } else {
      inviaStatoPubblico(io, u.stanza, partita);
    }
  });

  socket.on("lupus_colpo_cacciatore", (targetId) => {
    const u = utentiConnessi.get(socket.id);
    const partita = u ? partiteLupus.get(u.stanza) : null;
    if (!partita || !partita.attiva || partita.fase !== "Cacciatore_Rogo" || partita.cacciatoreAttivoId !== socket.id) return;
    const bersaglio = partita.giocatori.find((g) => g.id === targetId && g.vivo);
    if (!bersaglio) return;

    bersaglio.vivo = false;
    partita.cacciatoreAttivoId = null;
    partita.colpitoCacciatore = { id: bersaglio.id, nome: bersaglio.nome, ora: Date.now() };
    fermaTimer(partita);
    io.to(u.stanza).emit("avviso_stanza", "SPARO! Ultimo colpo del Cacciatore! " + bersaglio.nome + " (" + bersaglio.ruolo + ") cade a terra!");
    avviaFaseSpettacoloRogo(io, u.stanza, partita, 10);
  });

  socket.on("lupus_riempi_bot", () => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    let conteggio = Array.from(utentiConnessi.values()).filter((x) => x.stanza === u.stanza).length;
    let num = conteggio + 1;
    while (conteggio < 30) {
      const botId = "bot_" + num + "_" + Date.now();
      utentiConnessi.set(botId, { id: botId, nome: "Abitante " + num, stanza: u.stanza, lingua: "it", isBot: true });
      conteggio++;
      num++;
    }
    const listaPre = Array.from(utentiConnessi.values())
      .filter((x) => x.stanza === u.stanza)
      .map((x) => ({ id: x.id, nome: x.nome, vivo: true, voti: 0 }));
    io.to(u.stanza).emit("lupus_anteprima_stanza", listaPre);
    if (typeof aggiornaUtentiStanza === "function") aggiornaUtentiStanza(u.stanza);
    io.to(u.stanza).emit("avviso_stanza", "Citta completata con 30 abitanti pronta per il via!");
  });
}

function gestisciUscitaLupus(io, socketId, stanza) {
  const partita = partiteLupus.get(stanza);
  if (!partita || !partita.attiva) return;
  const g = partita.giocatori.find((x) => x.id === socketId && x.vivo);
  if (g) {
    g.vivo = false;
    io.to(stanza).emit("avviso_stanza", g.nome + " (" + g.ruolo + ") ha abbandonato.");
  }
  const umaniAncoraVivi = partita.giocatori.some((x) => !x.isBot && x.vivo);
  if (!umaniAncoraVivi) {
    fermaTimer(partita);
    partita.attiva = false;
    partiteLupus.delete(stanza);
    return;
  }
  const win = controllaVittoria(partita);
  if (win) { fermaTimer(partita); partita.attiva = false; partita.vincitore = win; }
  inviaStatoPubblico(io, stanza, partita);
}

/* Percorso: G:\MieiGiochi\lupus\lupus_server.js - Parte 3 (fine file) */
function instradaMessaggioLupus(io, socket, stanza, pacchetto) {
  const partita = partiteLupus.get(stanza);
  if (!partita || !partita.attiva) return false;
  const mittente = partita.giocatori.find((g) => g.id === socket.id);
  if (!mittente) {
    socket.emit("errore_chat", "Partita in corso: attendi la fine.");
    return true;
  }
  if (!mittente.vivo) {
    pacchetto.mittente = "(SPETTRO) " + pacchetto.mittente;
    partita.giocatori.forEach((g) => {
      if (!g.vivo && g.id !== socket.id) io.to(g.id).emit("nuovo_messaggio", pacchetto);
    });
    return true;
  }
  if (partita.fase === "Notte") {
    if (mittente.ruolo !== "Lupo") {
      socket.emit("errore_chat", "E notte! Dormi fino all'alba.");
      return true;
    }
    pacchetto.mittente = "(LUPI) " + pacchetto.mittente;
    partita.giocatori.forEach((g) => {
      if (g.vivo && g.ruolo === "Lupo" && g.id !== socket.id) io.to(g.id).emit("nuovo_messaggio", pacchetto);
    });
    return true;
  }
  return false;
}

function isPartitaLupusAttiva(stanza) {
  const p = partiteLupus.get(stanza);
  return Boolean(p && p.attiva);
}

module.exports = {
  registraEventiLupus,
  gestisciUscitaLupus,
  instradaMessaggioLupus,
  isPartitaLupusAttiva
};
