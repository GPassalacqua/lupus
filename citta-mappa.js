/* citta-mappa.js - Sfondo citta, 32 case, buio graduale e Rogo del Savonarola */
const CittaMappa = {
  buioAttuale: 0,
  faloAttivoFino: 0,
  nomeBruciato: "",
  caseCoords: [],
  scintille: [],

  inizializzaCase(larghezza, altezza) {
    this.caseCoords = [];
    for (let i = 0; i < 10; i++) this.caseCoords.push({ x: 55 + i * 82, y: 38 });
    for (let i = 0; i < 10; i++) this.caseCoords.push({ x: 55 + i * 82, y: altezza - 45 });
    for (let i = 0; i < 6; i++) {
      this.caseCoords.push({ x: 45, y: 95 + i * 48 });
      this.caseCoords.push({ x: larghezza - 45, y: 95 + i * 48 });
    }
  },

  accendiFalo(nomeCondannato) {
    this.nomeBruciato = nomeCondannato || "Condannato";
    this.faloAttivoFino = Date.now() + 12000;
    this.scintille = [];
    for (let i = 0; i < 35; i++) {
      this.scintille.push({ dx: (Math.random() - 0.5) * 70, dy: Math.random() * 80, vel: 0.8 + Math.random() * 1.5 });
    }
  },

  disegnaSfondo(ctx, w, h, giocatori) {
    ctx.fillStyle = "#4d7c0f";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#a8a29e";
    ctx.fillRect(95, 72, w - 190, h - 144);
    ctx.fillStyle = "#65a30d";
    ctx.fillRect(130, 105, w - 260, h - 210);

    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = "#d6d3d1";
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#78716c";
    ctx.lineWidth = 3;
    ctx.stroke();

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
        ctx.font = "9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ab.nome.slice(0, 10), c.x, c.y + 21);
      }
    }
  },

  disegnaFalo(ctx, w, h) {
    if (Date.now() > this.faloAttivoFino) return;
    const cx = w / 2, cy = h / 2 + 12;
    const t = Date.now() / 100;

    // Bagliore caldo sulla piazza
    const grad = ctx.createRadialGradient(cx, cy - 25, 10, cx, cy - 25, 105);
    grad.addColorStop(0, "rgba(251, 146, 60, 0.55)");
    grad.addColorStop(1, "rgba(251, 146, 60, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy - 25, 105, 0, Math.PI * 2);
    ctx.fill();

    // Palo centrale del rogo
    ctx.fillStyle = "#291509";
    ctx.fillRect(cx - 4, cy - 75, 8, 75);

    // Catasta piramidale di legna (stile Savonarola)
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 7;
    for (let livello = 0; livello < 4; livello++) {
      const larg = 48 - livello * 9;
      const yLiv = cy - livello * 10;
      ctx.beginPath();
      ctx.moveTo(cx - larg, yLiv);
      ctx.lineTo(cx + larg, yLiv - 6);
      ctx.moveTo(cx + larg, yLiv);
      ctx.lineTo(cx - larg, yLiv - 6);
      ctx.stroke();
    }

    // Lingue di fuoco grandi e alte
    const altFiamma = 72 + Math.sin(t) * 12;
    ctx.fillStyle = "rgba(220, 38, 38, 0.88)";
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy);
    ctx.quadraticCurveTo(cx - 30, cy - altFiamma * 0.7, cx + Math.sin(t * 1.3) * 10, cy - altFiamma);
    ctx.quadraticCurveTo(cx + 30, cy - altFiamma * 0.7, cx + 46, cy);
    ctx.fill();

    ctx.fillStyle = "rgba(249, 115, 22, 0.92)";
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy);
    ctx.quadraticCurveTo(cx - 18, cy - altFiamma * 0.55, cx - Math.cos(t) * 8, cy - altFiamma * 0.8);
    ctx.quadraticCurveTo(cx + 18, cy - altFiamma * 0.55, cx + 32, cy);
    ctx.fill();

    ctx.fillStyle = "rgba(250, 204, 21, 0.96)";
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy);
    ctx.quadraticCurveTo(cx, cy - altFiamma * 0.55, cx + 18, cy);
    ctx.fill();

    // Scintille che salgono
    ctx.fillStyle = "#fef08a";
    this.scintille.forEach((s) => {
      s.dy += s.vel;
      if (s.dy > 95) s.dy = 0;
      ctx.fillRect(cx + s.dx + Math.sin(t + s.dy * 0.1) * 6, cy - 15 - s.dy, 2.5, 2.5);
    });

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ROGO IN PIAZZA: " + this.nomeBruciato.toUpperCase(), cx, cy - 86);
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
