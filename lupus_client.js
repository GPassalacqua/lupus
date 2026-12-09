let mioRuoloLupus = null;
let mioProfilo = { nome: "", lingua: "it", registrato: false };
window.socket = io();

window.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    const nick = params.get("nick") || localStorage.getItem("game_nick") || "";
    const lang = params.get("lang") || localStorage.getItem("game_lang") || "it";

    const host = window.location.hostname;
    const isLocal = (host === "localhost" || host === "127.0.0.1");
    const fromHub = document.referrer.includes("altervista.org") || params.get("src") === "altervista";

    if (!isLocal && !fromHub) {
        document.getElementById("msgAccesso").textContent = "Accesso negato: entra dalla Sala Giochi Altervista.";
        return;
    }

    document.getElementById("inputNick").value = nick;
    document.getElementById("selectLingua").value = lang;
    document.getElementById("msgAccesso").textContent = "Conferma Nickname e Lingua:";
    document.getElementById("formAccesso").style.display = "block";
    collegaSocketLupus();
});

function accediAlGioco() {
    const nome = document.getElementById("inputNick").value.trim();
    const lingua = document.getElementById("selectLingua").value;
    if (!nome) return alert("Inserisci un Nickname!");

    localStorage.setItem("game_nick", nome);
    localStorage.setItem("game_lang", lingua);
    mioProfilo = { nome, lingua, registrato: true };

    document.getElementById("tagLinguaPlayer").textContent = lingua.toUpperCase();
    document.getElementById("schermataAccesso").style.display = "none";
    document.getElementById("schermataGioco").style.display = "flex";

    window.socket.emit("registra_e_entra", {
        nome: nome,
        lingua: lingua,
        stanza: "Lupus - Piazza Centrale",
        creaNuova: false
    });
}

function avviaPartita() { window.socket.emit("lupus_avvia"); }
function aggiungiBot() { window.socket.emit("lupus_riempi_bot"); }
function forzaProssimaFase() { window.socket.emit("lupus_forza_fase"); }

function aggiungiLogTradotto(testoItaliano, inEvidenza = false) {
    const logBox = document.getElementById("logGiocoScorrevole");
    const tradBox = document.getElementById("boxMessaggiTradotti");
    const riga = document.createElement("div");
    riga.style.marginBottom = "6px";
    riga.textContent = testoItaliano;

    if (typeof traduciTesto === "function" && mioProfilo.lingua !== "it") {
        traduciTesto(testoItaliano, "it", mioProfilo.lingua).then(trad => {
            riga.textContent = trad;
            if (inEvidenza && tradBox) tradBox.textContent = trad;
        });
    } else if (inEvidenza && tradBox) {
        tradBox.textContent = testoItaliano;
    }

    if (logBox) {
        logBox.appendChild(riga);
        logBox.scrollTop = logBox.scrollHeight;
    }
}

function collegaSocketLupus() {
    window.socket.on("lupus_tuo_ruolo", (ruolo) => {
        mioRuoloLupus = ruolo;
        document.getElementById("boxMioRuolo").textContent = "Ruolo: " + ruolo.toUpperCase();
        aggiungiLogTradotto("Il tuo ruolo segreto e: " + ruolo, true);
    });

    window.socket.on("lupus_tick", (sec) => {
        const min = Math.floor(sec / 60);
        const s = String(sec % 60).padStart(2, "0");
        document.getElementById("labelTimer").textContent = min + ":" + s;
    });

    window.socket.on("avviso_stanza", (msg) => {
        aggiungiLogTradotto(msg, true);
    });

    window.socket.on("errore_chat", (err) => {
        aggiungiLogTradotto("ATTENZIONE: " + err, true);
    });

    window.socket.on("lupus_stato", (stato) => {
        if (typeof CittaLupus !== "undefined") CittaLupus.aggiornaStato(stato);

        document.getElementById("btnAvviaPartita").style.display = stato.attiva ? "none" : "inline-block";
        document.getElementById("btnAggiungiBot").style.display = stato.attiva ? "none" : "inline-block";

        const icona = stato.fase === "Notte" ? "&#127769;" : "&#9728;";
        document.getElementById("labelFase").innerHTML = icona + " " + stato.fase + " " + stato.giorno;

        aggiornaBarraGiocatori(stato);
    });
}

function aggiornaBarraGiocatori(stato) {
    const ul = document.getElementById("listaNomiGiocatori");
    if (!ul) return;
    ul.innerHTML = "";

    const io = stato.giocatori.find(g => g.id === window.socket.id);
    const sonoVivo = io && io.vivo;

    stato.giocatori.forEach(g => {
        const li = document.createElement("li");
        if (!g.vivo) li.className = "giocatore-morto";

        let btnHTML = "";
        const isMe = g.id === window.socket.id;

        if (stato.attiva && sonoVivo && g.vivo && !isMe) {
            if (stato.fase === "Giorno") {
                btnHTML = `<button class="btn-vota" onclick="window.socket.emit('lupus_vota_giorno', '${g.id}')">Vota (${g.voti})</button>`;
            } else if (stato.fase === "Notte" && ["Lupo", "Veggente", "Guardia"].includes(mioRuoloLupus)) {
                btnHTML = `<button class="btn-vota" onclick="window.socket.emit('lupus_azione_notte', '${g.id}')">Agisci</button>`;
            }
        }

        li.innerHTML = `<span>${g.nome}</span> ${btnHTML}`;
        ul.appendChild(li);
    });
}
