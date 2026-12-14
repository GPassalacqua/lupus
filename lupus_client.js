/* lupus_client.js - Tavolo 80%, lista cliccabile 20% e colpo del Cacciatore */
(function () {
  let mioRuoloLupus = null;
  const ICONA_SOLE = "&#9728;";
  const ICONA_LUNA = "&#127769;";
  const ICONA_TESCHIO = "&#128128;";
  const ICONA_FUOCO = "&#128293;";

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
  }

  function collegaSocketLupus() {
    if (!window.socket && typeof io === "function") window.socket = io();
    if (!window.socket) { setTimeout(collegaSocketLupus, 200); return; }

    window.socket.on("ingresso_confermato", () => {
      mioRuoloLupus = null;
      const badge = document.getElementById("lupus-ruolo-badge");
      if (badge) badge.textContent = "In attesa di inizio partita...";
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
        info.innerHTML = stato.vincitore
          ? `<b data-ui>Partita terminata! Vincitori:</b> <b>${stato.vincitore}</b>`
          : `<span data-ui>In attesa di giocatori al tavolo (minimo 4)...</span>`;
        if (typeof applicaLinguaInterfaccia === "function") applicaLinguaInterfaccia();
        return;
      }

      if (btnAvvia) btnAvvia.style.display = "none";
      if (btnBot) btnBot.style.display = "none";
      if (typeof annullaSussurro === "function") annullaSussurro();

      if (area80) {
        area80.classList.toggle("notte", stato.fase === "Notte");
        area80.classList.toggle("giorno", stato.fase !== "Notte");
      }

      const ioGioco = stato.giocatori.find((g) => g.id === window.socket.id);
      const sonoVivo = ioGioco && ioGioco.vivo;
      const sonoCacciatoreAlRogo = stato.fase === "Cacciatore_Rogo" && stato.cacciatoreAttivoId === window.socket.id;
      const iconaFase = stato.fase === "Notte" ? ICONA_LUNA : (stato.fase === "Cacciatore_Rogo" ? ICONA_FUOCO : ICONA_SOLE);

      let istruzioneAzione = "";
      if (sonoCacciatoreAlRogo) istruzioneAzione = ` - <b style="color:#facc15;">CLICCA UN NOME IN LISTA PER SPARARE!</b>`;
      else if (sonoVivo && stato.fase === "Giorno") istruzioneAzione = ` - <span style="color:#fde047;">Clicca un nome a destra per votare</span>`;
      else if (sonoVivo && stato.fase === "Notte" && (mioRuoloLupus === "Lupo" || mioRuoloLupus === "Veggente" || mioRuoloLupus === "Guardia")) {
        istruzioneAzione = ` - <span style="color:#c4b5fd;">Clicca un nome a destra (${mioRuoloLupus})</span>`;
      }

      info.innerHTML = `${iconaFase} <b>${stato.fase}</b> (Giorno ${stato.giorno}) - <b id="lupus-timer">${stato.secondiRimasti}s</b>`
        + istruzioneAzione
        + (!sonoVivo && !sonoCacciatoreAlRogo ? ` - <span style="color:#ef4444; font-weight:bold;">${ICONA_TESCHIO} Eliminato</span>` : "");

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
            else if (sonoVivo && stato.fase === "Notte" && (mioRuoloLupus === "Lupo" || mioRuoloLupus === "Veggente" || mioRuoloLupus === "Guardia")) {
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

  window.addEventListener("DOMContentLoaded", () => {
    collegaEventiBottoniLupus();
    collegaSocketLupus();
  });
})();
