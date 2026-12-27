/* Percorso: G:\MieiGiochi\lupus\lupus_client.js */
(function () {
  let mioRuoloLupus = null;

  function sbloccaChatGioco(abilitata, placeholderTesto) {
    const inp = document.getElementById("msgInput");
    const btn = document.getElementById("btnInvia");
    if (inp) {
      inp.disabled = !abilitata;
      if (placeholderTesto) inp.placeholder = placeholderTesto;
    }
    if (btn) btn.disabled = !abilitata;
  }

  function creaStanzaLupusPersonalizzata() {
    if (!window.socket || typeof mioProfilo === "undefined" || !mioProfilo.registrato) return;
    const nomeTavolo = prompt("Nome del nuovo tavolo Lupus (es. Amici):");
    if (!nomeTavolo || !nomeTavolo.trim()) return;
    const passTavolo = prompt("Password del tavolo (lascia vuoto per tavolo aperto):") || "";
    const nomeCompleto = ("Lupus - " + nomeTavolo.trim()).slice(0, 25);

    window.socket.emit("registra_e_entra", {
      nome: mioProfilo.nome,
      userPass: mioProfilo.userPass,
      browserId: typeof ottieniBrowserId === "function" ? ottieniBrowserId() : "",
      lingua: mioProfilo.lingua,
      avatar: mioProfilo.avatar,
      cambiaAvatar: false,
      stanza: nomeCompleto,
      password: passTavolo.trim(),
      creaNuova: true
    });
  }

  function aggiornaListaSidebar(giocatori) {
    const box = document.getElementById("lista-giocatori-compatta");
    const countSpan = document.getElementById("conteggio-vivi-sidebar");
    if (!box) return;
    box.innerHTML = "";
    let vivi = 0;

    giocatori.forEach((g) => {
      if (g.vivo) vivi++;
      const div = document.createElement("div");
      div.className = "voce-giocatore-sidebar" + (g.vivo ? "" : " morto");
      const votiTag = g.vivo && g.voti > 0 ? " (" + g.voti + ")" : "";
      div.textContent = g.nome + votiTag;
      div.title = g.nome + (g.ruoloRivelato ? " - " + g.ruoloRivelato : "");
      box.appendChild(div);
    });
    if (countSpan) countSpan.textContent = vivi + "/" + giocatori.length;
  }

  function collegaEventiBottoniLupus() {
    const btnTavolo = document.getElementById("btn-nuovo-tavolo-lupus");
    if (btnTavolo) btnTavolo.addEventListener("click", creaStanzaLupusPersonalizzata);

    const btnAvvia = document.getElementById("btn-avvia-lupus");
    if (btnAvvia) btnAvvia.addEventListener("click", () => {
      if (window.socket) window.socket.emit("lupus_avvia");
    });

    const btnBot = document.getElementById("btn-bot-lupus");
    if (btnBot) btnBot.addEventListener("click", () => {
      if (window.socket) window.socket.emit("lupus_riempi_bot");
    });

    const btnTornaHub = document.getElementById("btn-torna-hub");
    if (btnTornaHub) {
      btnTornaHub.addEventListener("click", (e) => {
        e.preventDefault();
        const params = new URLSearchParams(window.location.search);
        const nome = (typeof mioProfilo !== "undefined" && mioProfilo.nome)
          ? mioProfilo.nome
          : (params.get("nick") || "");
        const lingua = (typeof mioProfilo !== "undefined" && mioProfilo.lingua)
          ? mioProfilo.lingua
          : (params.get("lang") || "it");

        const q = new URLSearchParams();
        if (nome) q.set("nick", nome);
        if (lingua) q.set("lang", lingua);

        const baseHub = "https://" + "gpass.altervista" + ".org/Giochi/";
        window.location.href = q.toString() ? (baseHub + "?" + q.toString()) : baseHub;
      });
    }
  }

  let tentativiAttesaSocket = 0;

  function inviaAccessoInizialeLupus() {
    if (window.accessoLupusInviato) return;
    const params = new URLSearchParams(window.location.search);
    const nickUrl = (params.get("nick") || "").trim().slice(0, 15);
    const langUrl = (params.get("lang") || "it").trim().toLowerCase();
    const stanzaUrl = (params.get("stanza") || "Generale").trim().slice(0, 25);

    const nomeFinale = nickUrl || (typeof mioProfilo !== "undefined" && mioProfilo.nome ? mioProfilo.nome : "Ospite");
    const linguaFinale = langUrl || (typeof mioProfilo !== "undefined" && mioProfilo.lingua ? mioProfilo.lingua : "it");

    window.accessoLupusInviato = true;
    window.socket.emit("registra_e_entra", {
      nome: nomeFinale,
      userPass: "",
      browserId: typeof ottieniBrowserId === "function" ? ottieniBrowserId() : "",
      lingua: linguaFinale,
      avatar: (typeof mioProfilo !== "undefined" && mioProfilo.avatar) ? mioProfilo.avatar : "",
      cambiaAvatar: false,
      stanza: stanzaUrl,
      password: "",
      creaNuova: stanzaUrl !== "Generale"
    });
  }

  function collegaSocketLupus() {
    if (!window.socket && tentativiAttesaSocket < 20) {
      tentativiAttesaSocket++;
      setTimeout(collegaSocketLupus, 250);
      return;
    }
    if (!window.socket && typeof io === "function") {
      window.socket = io();
    }
    if (!window.socket) {
      setTimeout(collegaSocketLupus, 250);
      return;
    }

    if (typeof altriUtentiPresenti !== "undefined") {
      altriUtentiPresenti = true;
    }

    if (window.socket.connected) {
      inviaAccessoInizialeLupus();
    } else {
      window.socket.once("connect", inviaAccessoInizialeLupus);
    }

    const btnOrdineLupus = document.getElementById("btn-fissa-ordine-lupus");
    if (btnOrdineLupus) {
      btnOrdineLupus.addEventListener("click", () => {
        const nuovoTesto = prompt("Scrivi l'ordine o avviso per tutti nella stanza (lascia vuoto per cancellare):");
        if (nuovoTesto === null) return;
        window.socket.emit("imposta_ordine", nuovoTesto.trim() || null);
      });
    }

/* seconda parte lupus_client.js  */
    window.socket.on("utenti_stanza", () => {
      if (typeof altriUtentiPresenti !== "undefined") altriUtentiPresenti = true;
    });

    window.socket.on("ordine_stanza", async (datiOrdine) => {
      const spanOrdine = document.getElementById("testo-ordine-visibile");
      if (!spanOrdine) return;

      const testoGrezzo = typeof datiOrdine === "string"
        ? datiOrdine
        : (datiOrdine && datiOrdine.testo ? datiOrdine.testo : "");

      if (!testoGrezzo) {
        spanOrdine.textContent = "Nessun ordine fissato nella stanza.";
        return;
      }

      const lingua = (typeof mioProfilo !== "undefined" && mioProfilo.lingua) ? mioProfilo.lingua : "it";
      const testo = typeof traduciTestoGioco === "function"
        ? await traduciTestoGioco(testoGrezzo, lingua)
        : testoGrezzo;

      spanOrdine.innerHTML = "<b>ORDINE:</b> " + testo;
    });

    window.socket.on("ingresso_confermato", () => {
      mioRuoloLupus = null;
      const badge = document.getElementById("lupus-ruolo-badge");
      if (badge) badge.textContent = "In attesa di inizio partita...";
      sbloccaChatGioco(true, "Scrivi un messaggio nella stanza...");
    });

    window.socket.on("lupus_tuo_ruolo", (ruolo) => {
      mioRuoloLupus = ruolo;
      const badge = document.getElementById("lupus-ruolo-badge");
      if (badge) badge.textContent = "Ruolo Segreto: " + ruolo.toUpperCase();
    });

    window.socket.on("lupus_tick", (sec) => {
      const span = document.getElementById("lupus-timer");
      if (span) span.textContent = sec + "s";
    });

    window.socket.on("lupus_anteprima_stanza", (lista) => {
      aggiornaListaSidebar(lista);
      sbloccaChatGioco(true, "Discuti con gli abitanti...");
    });

    window.socket.on("lupus_stato", (stato) => {
      const area80 = document.getElementById("area-principale-gioco");
      const info = document.getElementById("lupus-info-fase");
      const btnAvvia = document.getElementById("btn-avvia-lupus");
      const btnBot = document.getElementById("btn-bot-lupus");
      if (!info) return;

      if (typeof CittaLupus !== "undefined") CittaLupus.aggiornaStato(stato);

      if (!stato.attiva) {
        aggiornaListaSidebar(stato.giocatori || []);
        if (area80) { area80.classList.remove("notte"); area80.classList.add("giorno"); }
        if (btnAvvia) btnAvvia.style.display = "inline-block";
        if (btnBot) btnBot.style.display = "inline-block";
        sbloccaChatGioco(true, "Discuti in sala d'attesa...");
        info.innerHTML = stato.vincitore
          ? `<b data-ui>Partita terminata! Vincitori:</b> <b>${stato.vincitore}</b>`
          : `<span data-ui>In attesa di giocatori al tavolo (minimo 4)...</span>`;
        if (typeof applicaLinguaInterfaccia === "function") applicaLinguaInterfaccia();
        return;
      }

      if (btnAvvia) btnAvvia.style.display = "none";
      if (btnBot) btnBot.style.display = "none";

      const isNotte = stato.fase === "Notte";
      if (area80) {
        area80.classList.toggle("notte", isNotte);
        area80.classList.toggle("giorno", !isNotte);
      }

      const ioGioco = stato.giocatori.find((g) => g.id === window.socket.id);
      const sonoVivo = ioGioco && ioGioco.vivo;
      const sonoCacciatoreAlRogo = stato.fase === "Cacciatore_Rogo" && stato.cacciatoreAttivoId === window.socket.id;

      if (!isNotte) {
        sbloccaChatGioco(true, sonoVivo ? "Discuti in piazza..." : "Parla con gli altri spettri...");
      } else if (sonoVivo && mioRuoloLupus === "Lupo") {
        sbloccaChatGioco(true, "Chat segreta dei Lupi...");
      } else {
        sbloccaChatGioco(false, "E notte! Attendi l'alba...");
      }

      let istruzioneAzione = "";
      if (sonoCacciatoreAlRogo) istruzioneAzione = ` - <b style="color:#facc15;">CLICCA UN NOME IN LISTA PER SPARARE!</b>`;
      else if (stato.fase === "Rogo") istruzioneAzione = ` - <b style="color:#fb923c;">ROGO IN PIAZZA!</b>`;
      else if (sonoVivo && stato.fase === "Giorno") istruzioneAzione = ` - <span style="color:#fde047;">Clicca un nome a destra per votare</span>`;
      else if (sonoVivo && isNotte && (mioRuoloLupus === "Lupo" || mioRuoloLupus === "Veggente" || mioRuoloLupus === "Guardia")) {
        istruzioneAzione = ` - <span style="color:#c4b5fd;">Clicca un nome a destra (${mioRuoloLupus})</span>`;
      }

      info.innerHTML = `<b>${stato.fase}</b> (Giorno ${stato.giorno}) - <b id="lupus-timer">${stato.secondiRimasti}s</b>`
        + istruzioneAzione
        + (!sonoVivo && !sonoCacciatoreAlRogo ? ` - <span style="color:#ef4444; font-weight:bold;">Eliminato</span>` : "");

      const boxSidebar = document.getElementById("lista-giocatori-compatta");
      const countSpan = document.getElementById("conteggio-vivi-sidebar");
      if (boxSidebar) {
        boxSidebar.innerHTML = "";
        let vivi = 0;
        stato.giocatori.forEach((g) => {
          if (g.vivo) vivi++;
          const div = document.createElement("div");
          const isMe = g.id === window.socket.id;
          let azioneClick = null;

          if (g.vivo && !isMe) {
            if (sonoCacciatoreAlRogo) azioneClick = () => window.socket.emit("lupus_colpo_cacciatore", g.id);
            else if (sonoVivo && stato.fase === "Giorno") azioneClick = () => window.socket.emit("lupus_vota_giorno", g.id);
            else if (sonoVivo && isNotte && (mioRuoloLupus === "Lupo" || mioRuoloLupus === "Veggente" || mioRuoloLupus === "Guardia")) {
              azioneClick = () => window.socket.emit("lupus_azione_notte", g.id);
            }
          }

          div.className = "voce-giocatore-sidebar" + (g.vivo ? "" : " morto") + (azioneClick ? " cliccabile" : "");
          const votiTag = g.vivo && g.voti > 0 ? " (" + g.voti + ")" : "";
          div.textContent = (isMe ? "* " : "") + g.nome + votiTag;
          div.title = azioneClick ? "Clicca per selezionare " + g.nome : (g.ruoloRivelato || g.nome);
          if (azioneClick) div.onclick = azioneClick;
          boxSidebar.appendChild(div);
        });
        if (countSpan) countSpan.textContent = vivi + "/" + stato.giocatori.length;
      }

      if (typeof applicaLinguaInterfaccia === "function") applicaLinguaInterfaccia();
    });
  }

  function inizializzaChatELingueLupus() {
    const btnApriChat = document.getElementById("btn-apri-chat-gioco");
    const btnChiudiChat = document.getElementById("btn-chiudi-chat-gioco");
    const pannelloChat = document.getElementById("pannello-chat-flottante");

    if (btnApriChat && pannelloChat && !btnApriChat.dataset.drawerCollegato) {
      btnApriChat.dataset.drawerCollegato = "1";
      btnApriChat.addEventListener("click", () => {
        const aperto = pannelloChat.style.display === "flex" || pannelloChat.classList.contains("aperto");
        if (aperto) {
          pannelloChat.style.display = "none";
          pannelloChat.classList.remove("aperto");
        } else {
          pannelloChat.style.display = "flex";
          pannelloChat.classList.add("aperto");
          const badge = document.getElementById("badge-nuovi-msg");
          if (badge) badge.textContent = "0";
        }
      });
    }

    if (btnChiudiChat && pannelloChat && !btnChiudiChat.dataset.drawerCollegato) {
      btnChiudiChat.dataset.drawerCollegato = "1";
      btnChiudiChat.addEventListener("click", () => {
        pannelloChat.style.display = "none";
        pannelloChat.classList.remove("aperto");
      });
    }

    const selLingua = document.getElementById("miaLingua");
    if (selLingua && selLingua.options.length === 0) {
      if (typeof generaOpzioniLingueHTML === "function") {
        selLingua.innerHTML = generaOpzioniLingueHTML();
      } else if (typeof popolaSelectLingue === "function") {
        popolaSelectLingue("it");
      }
      const params = new URLSearchParams(window.location.search);
      const langIniziale = (params.get("lang") || localStorage.getItem("hub_lang") || "it").toLowerCase();
      sessionStorage.removeItem("linguaSessioneTemp");
      if (selLingua.options.length > 0) {
        selLingua.value = langIniziale;
      }
      if (typeof mioProfilo !== "undefined") mioProfilo.lingua = langIniziale;
      if (typeof applicaLinguaInterfaccia === "function") {
        applicaLinguaInterfaccia(langIniziale, false);
      }
      selLingua.addEventListener("change", () => {
        const scelta = selLingua.value;
        if (typeof mioProfilo !== "undefined") mioProfilo.lingua = scelta;
        if (window.socket) window.socket.emit("cambia_lingua", scelta);
        if (typeof applicaLinguaInterfaccia === "function") {
          applicaLinguaInterfaccia(scelta, false);
        }
      });
    }

    const inp = document.getElementById("msgInput");
    const btn = document.getElementById("btnInvia");
    const box = document.getElementById("chatBox");

    async function spedisciMessaggioLupus() {
      if (!inp || inp.disabled) return;
      const testo = inp.value.trim();
      if (!testo || !window.socket) return;
      inp.value = "";

      const nomeMio = (typeof mioProfilo !== "undefined" && mioProfilo.nome) ? mioProfilo.nome : "Tu";
      const linguaMia = (typeof mioProfilo !== "undefined" && mioProfilo.lingua) ? mioProfilo.lingua : "it";
      const stanzaMia = (typeof mioProfilo !== "undefined" && mioProfilo.stanza) ? mioProfilo.stanza : "Generale";

      if (box) {
        const riga = document.createElement("div");
        riga.style.marginBottom = "4px";
        riga.innerHTML = `<b>${nomeMio} (Tu):</b> ${testo}`;
        box.appendChild(riga);
        box.scrollTop = box.scrollHeight;
      }

      let testoUniv = testo;
      if (typeof traduciTesto === "function") {
        try {
          testoUniv = await traduciTesto(testo, linguaMia, "en");
        } catch (e) {}
      }

      window.socket.emit("messaggio_universale", {
        mittente: nomeMio,
        stanza: stanzaMia,
        testoUniversale: testoUniv,
        terminiProtetti: []
      });
    }

    if (btn && !btn.dataset.lupusCollegato) {
      btn.dataset.lupusCollegato = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        spedisciMessaggioLupus();
      });
    }

    if (inp && !inp.dataset.lupusCollegato) {
      inp.dataset.lupusCollegato = "1";
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          spedisciMessaggioLupus();
        }
      });
    }
  }

  function inizializzaAmiciLupus() {
    const pannello = document.getElementById("pannello-amici-flottante");
    const btnApri = document.getElementById("btn-apri-amici-gioco");
    const btnChiudi = document.getElementById("btn-chiudi-amici-gioco");
    const btnAdd1 = document.getElementById("btn-aggiungi-amico-manuale");
    const btnAdd2 = document.getElementById("btn-aggiungi-amico-pannello");

    function chiediEAggiungiAmico() {
      const nick = prompt("Inserisci il Nickname dell'amico da aggiungere:");
      if (!nick || !nick.trim()) return;
      if (typeof aggiungiAmico === "function") {
        aggiungiAmico(nick.trim());
      } else {
        const raw = localStorage.getItem("chatAlleanzaAmici");
        const arr = raw ? JSON.parse(raw) : new Array();
        if (!arr.some((a) => a.toLowerCase() === nick.trim().toLowerCase())) {
          arr.push(nick.trim().slice(0, 15));
          localStorage.setItem("chatAlleanzaAmici", JSON.stringify(arr));
        }
      }
      if (typeof aggiornaBarraAmiciUI === "function") aggiornaBarraAmiciUI();
      if (pannello) pannello.style.display = "flex";
    }

    if (btnApri && pannello) {
      btnApri.addEventListener("click", () => {
        const aperto = pannello.style.display === "flex";
        pannello.style.display = aperto ? "none" : "flex";
        if (!aperto && typeof aggiornaBarraAmiciUI === "function") {
          aggiornaBarraAmiciUI();
          if (typeof richiediStatoAmici === "function") richiediStatoAmici();
        }
      });
    }

    if (btnChiudi && pannello) {
      btnChiudi.addEventListener("click", () => {
        pannello.style.display = "none";
      });
    }

    if (btnAdd1) btnAdd1.addEventListener("click", chiediEAggiungiAmico);
    if (btnAdd2) btnAdd2.addEventListener("click", chiediEAggiungiAmico);

    if (typeof aggiornaBarraAmiciUI === "function") aggiornaBarraAmiciUI();
  }

  window.addEventListener("DOMContentLoaded", () => {
    collegaEventiBottoniLupus();
    collegaSocketLupus();
    inizializzaAmiciLupus();
    setTimeout(inizializzaChatELingueLupus, 800);
    setTimeout(inizializzaChatELingueLupus, 2000);
    setTimeout(() => {
      if (typeof aggiornaBarraAmiciUI === "function") aggiornaBarraAmiciUI();
    }, 1500);
  });
})();
