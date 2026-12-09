/* citta-mappa.js - Sfondo citta, 32 case, buio graduale e falo in piazza */
const CittaMappa = {
  buioAttuale: 0,
  faloAttivoFino: 0,
  nomeBruciato: "",
  caseCoords: [],

  inizializzaCase(larghezza, altezza) {
    this.caseCoords = [];
    const perLatoSup = 10;
    const perLatoInf = 10;
    const perLatoVert = 6;

    for (let i = 0; i < perLatoSup; i++) {
      this.caseCoords.push({ x: 55 + i * 82, y: 38 });
    }
    for (let i = 0; i < perLatoInf; i++) {
      this.caseCoords.push({ x: 55 + i * 82, y: altezza - 45 });
    }
    for (let i = 0; i < perLatoVert; i++) {
      this.caseCoords.push({ x: 45, y: 95 + i * 48 });
      this.caseCoords.push({ x: larghezza - 45, y: 95 + i * 48 });
    }
  },

  accendiFalo(nomeCondannato) {
    this.nomeBruciato = nomeCondannato || "Sospetto";
    this.faloAttivoFino = Date.now() + 9000;
  },

  disegnaSfondo(ctx, w, h, giocatori) {
    ctx.fillStyle = "#4d7c0f";
    ctx.fillRect(0, 0, w, h);

    // Strade ad anello e croce centrale
    ctx.fillStyle = "#a8a29e";
    ctx.fillRect(95, 72, w - 190, h - 144);
    ctx.fillStyle = "#65a30d";
    ctx.fillRect(130, 105, w - 260, h - 210);

    // Piazza centrale lastricata
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = "#d6d3d1";
    ctx.beginPath();
    ctx.arc(cx, cy, 85, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#78716c";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Disegna le case dei giocatori
    for (let i = 0; i < this.caseCoords.length; i++) {
      const c = this.caseCoords.at(i);
      const ab = giocatori.at(i);
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(c.x - 16, c.y - 10, 32, 22);
      ctx.fillStyle = ab && !ab.vivo ? "#475569" : "#b91c1c";
      ctx.beginPath();
      ctx.moveTo(c.x - 20, c.y - 10);
      ctx.lineTo(c.x, c.y - 24);
      ctx.lineTo(c.x + 20, c.y - 10);
      ctx.closePath();
      ctx.fill();

      if (ab) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ab.nome.slice(0, 10), c.x, c.y + 22);
      }
    }
  },

  disegnaFalo(ctx, w, h) {
    if (Date.now() > this.faloAttivoFino) return;
    const cx = w / 2;
    const cy = h / 2;
    const t = Date.now() / 120;

    // Ceppi di legna
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 12);
    ctx.lineTo(cx + 24, cy - 6);
    ctx.moveTo(cx + 24, cy + 12);
    ctx.lineTo(cx - 24, cy - 6);
    ctx.stroke();

    // Fiamme animate
    const rEst = 28 + Math.sin(t) * 6;
    ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
    ctx.beginPath();
    ctx.arc(cx, cy - 6, rEst, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(250, 204, 21, 0.95)";
    ctx.beginPath();
    ctx.arc(cx, cy - 4, rEst * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ROGO IN PIAZZA: " + this.nomeBruciato, cx, cy - 44);
  },

  disegnaOscurita(ctx, w, h, isNotte) {
    const target = isNotte ? 0.78 : 0;
    this.buioAttuale += (target - this.buioAttuale) * 0.02;
    if (this.buioAttuale > 0.01) {
      ctx.fillStyle = "rgba(10, 15, 35, " + this.buioAttuale.toFixed(3) + ")";
      ctx.fillRect(0, 0, w, h);
    }
  }
};
