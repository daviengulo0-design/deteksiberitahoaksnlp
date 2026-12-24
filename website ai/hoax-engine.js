/* Mesin deteksi hoaks di browser.
   Port Sastrawi (Nazief-Adriani / CS / ECS) + transformasi TF-IDF LinearSVC
   dari app.py, memakai data di hoax-data.js. */
(function () {
  "use strict";

  var DICT = new Set(
    String(window.KATA_DASAR_TEXT || "")
      .split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
  );
  var STOP = new Set(window.STOPWORDS_LIST || []);
  var SLANG = {
    yg: "yang", gak: "tidak", nggak: "tidak", tdk: "tidak", dgn: "dengan",
    utk: "untuk", krn: "karena", jg: "juga", sdh: "sudah", blm: "belum"
  };
  var BOCORAN = /cnn indonesia|cnnindonesia|kompas\.com|kompas|tempo\.co|tempo|turnbackhoax|mafindo|hoaks|hoax|disinformasi|misinformasi|salah|fakta|klarifikasi|penjelasan|penelusuran|narasi|kesimpulan|beredar/g;

  function has(w) { return DICT.has(w); }

  function Removal(subject, result, removedPart, affixType) {
    this.subject = subject;
    this.result = result;
    this.removedPart = removedPart;
    this.affixType = affixType;
  }

  function take(word, part) {
    if (!part) return word;
    var i = word.indexOf(part);
    if (i === -1) return word;
    return word.slice(0, i) + word.slice(i + part.length);
  }

  /* ---- aturan prefix (urutan sama dengan VisitorProvider Python) ---- */
  var GROUPS = [
    [function (w) { var m = /^ber([aiueo].*)$/.exec(w); return m ? m[1] : null; },
     function (w) { var m = /^ber([aiueo].*)$/.exec(w); return m ? "r" + m[1] : null; }],
    [function (w) {
      var m = /^ber([bcdfghjklmnpqrstvwxyz])([a-z])(.*)/.exec(w);
      if (!m) return null;
      if (/^er(.*)$/.test(m[3])) return null;
      return m[1] + m[2] + m[3];
    }],
    [function (w) {
      var m = /^ber([bcdfghjklmnpqrstvwxyz])([a-z])er([aiueo])(.*)/.exec(w);
      if (!m || m[1] === "r") return null;
      return m[1] + m[2] + "er" + m[3] + m[4];
    }],
    [function (w) { return w === "belajar" ? "ajar" : null; }],
    [function (w) {
      var m = /^be([bcdfghjklmnpqstvwxyz])(er[bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) { var m = /^ter([aiueo].*)$/.exec(w); return m ? m[1] : null; },
     function (w) { var m = /^ter([aiueo].*)$/.exec(w); return m ? "r" + m[1] : null; }],
    [function (w) {
      var m = /^ter([bcdfghjklmnpqrstvwxyz])er([aiueo].*)$/.exec(w);
      if (!m || m[1] === "r") return null;
      return m[1] + "er" + m[2];
    }],
    [function (w) {
      var m = /^ter([bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      if (!m || m[1] === "r" || /^er(.*)$/.test(m[2])) return null;
      return m[1] + m[2];
    }],
    [function (w) {
      var m = /^te([bcdfghjklmnpqrstvwxyz])er([bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      if (!m || m[1] === "r") return null;
      return m[1] + "er" + m[2] + m[3];
    }],
    [function (w) {
      var m = /^me([lrwy])([aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) { var m = /^mem([bfv])(.*)$/.exec(w); return m ? m[1] + m[2] : null; }],
    [function (w) { var m = /^mempe(.*)$/.exec(w); return m ? "pe" + m[1] : null; }],
    [function (w) { var m = /^mem([aiueo])(.*)$/.exec(w); return m ? "m" + m[1] + m[2] : null; },
     function (w) { var m = /^mem([aiueo])(.*)$/.exec(w); return m ? "p" + m[1] + m[2] : null; }],
    [function (w) { var m = /^men([cdjstz])(.*)$/.exec(w); return m ? m[1] + m[2] : null; }],
    [function (w) { var m = /^men([aiueo])(.*)$/.exec(w); return m ? "n" + m[1] + m[2] : null; },
     function (w) { var m = /^men([aiueo])(.*)$/.exec(w); return m ? "t" + m[1] + m[2] : null; }],
    [function (w) { var m = /^meng([g|h|q|k])(.*)$/.exec(w); return m ? m[1] + m[2] : null; }],
    [function (w) { var m = /^meng([aiueo])(.*)$/.exec(w); return m ? m[1] + m[2] : null; },
     function (w) { var m = /^meng([aiueo])(.*)$/.exec(w); return m ? "k" + m[1] + m[2] : null; },
     function (w) { var m = /^menge(.*)$/.exec(w); return m ? m[1] : null; },
     function (w) { var m = /^meng([aiueo])(.*)$/.exec(w); return m ? "ng" + m[1] + m[2] : null; }],
    [function (w) { var m = /^meny([aiueo])(.*)$/.exec(w); return m ? "ny" + m[1] + m[2] : null; },
     function (w) { var m = /^meny([aiueo])(.*)$/.exec(w); return m ? "s" + m[1] + m[2] : null; }],
    [function (w) {
      var m = /^memp([abcdfghijklmopqrstuvwxyz])(.*)$/.exec(w);
      return m ? "p" + m[1] + m[2] : null;
    }],
    [function (w) {
      var m = /^pe([wy])([aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) { var m = /^per([aiueo])(.*)$/.exec(w); return m ? m[1] + m[2] : null; },
     function (w) { var m = /^pe(r[aiueo])(.*)$/.exec(w); return m ? m[1] + m[2] : null; }],
    [function (w) {
      var m = /^per([bcdfghjklmnpqrstvwxyz])([a-z])(.*)$/.exec(w);
      if (!m || /^er(.*)$/.test(m[3])) return null;
      return m[1] + m[2] + m[3];
    }],
    [function (w) {
      var m = /^per([bcdfghjklmnpqrstvwxyz])([a-z])er([aiueo])(.*)$/.exec(w);
      if (!m || m[1] === "r") return null;
      return m[1] + m[2] + "er" + m[3] + m[4];
    }],
    [function (w) { var m = /^pem([bfv])(.*)$/.exec(w); return m ? m[1] + m[2] : null; }],
    [function (w) { var m = /^pem([aiueo])(.*)$/.exec(w); return m ? "m" + m[1] + m[2] : null; },
     function (w) { var m = /^pem([aiueo])(.*)$/.exec(w); return m ? "p" + m[1] + m[2] : null; }],
    [function (w) { var m = /^pen([cdjz])(.*)$/.exec(w); return m ? m[1] + m[2] : null; }],
    [function (w) { var m = /^pen([aiueo])(.*)$/.exec(w); return m ? "n" + m[1] + m[2] : null; },
     function (w) { var m = /^pen([aiueo])(.*)$/.exec(w); return m ? "t" + m[1] + m[2] : null; }],
    [function (w) {
      var m = /^peng([bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      return m ? m[1] + m[2] : null;
    }],
    [function (w) { var m = /^peng([aiueo])(.*)$/.exec(w); return m ? m[1] + m[2] : null; },
     function (w) { var m = /^peng([aiueo])(.*)$/.exec(w); return m ? "k" + m[1] + m[2] : null; },
     function (w) { var m = /^penge(.*)$/.exec(w); return m ? m[1] : null; }],
    [function (w) { var m = /^peny([aiueo])(.*)$/.exec(w); return m ? "ny" + m[1] + m[2] : null; },
     function (w) { var m = /^peny([aiueo])(.*)$/.exec(w); return m ? "s" + m[1] + m[2] : null; }],
    [function (w) {
      if (w === "pelajar") return "ajar";
      var m = /^pe(l[aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] : null;
    }],
    [function (w) {
      var m = /^pe([bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      if (!m || /^er(.*)$/.test(m[2])) return null;
      return m[1] + m[2];
    }],
    [function (w) {
      var m = /^ter([bcdfghjkpqstvxz])(er[bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) {
      var m = /^pe([bcdfghjkpqstvxz])(er[bcdfghjklmnpqrstvwxyz])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])(er[aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    },
     function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])er([aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])(el[aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    },
     function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])el([aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])(em[aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    },
     function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])em([aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])(in[aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    },
     function (w) {
      var m = /^([bcdfghjklmnpqrstvwxyz])in([aiueo])(.*)$/.exec(w);
      return m ? m[1] + m[2] + m[3] : null;
    }],
    [function (w) { var m = /^ku(.*)$/.exec(w); return m ? m[1] : null; }],
    [function (w) { var m = /^kau(.*)$/.exec(w); return m ? m[1] : null; }]
  ];

  var PRECEDENCE = [/^be(.*)lah$/, /^be(.*)an$/, /^me(.*)i$/, /^di(.*)i$/, /^pe(.*)i$/, /^ter(.*)i$/];

  var PREFIX_VISITORS = [removePlainPrefix];
  for (var gi = 0; gi < GROUPS.length; gi++) {
    PREFIX_VISITORS.push((function (group) {
      return function (ctx) { visitGroup(group, ctx); };
    })(GROUPS[gi]));
  }

  function visitGroup(group, ctx) {
    var result = null;
    for (var i = 0; i < group.length; i++) {
      result = group[i](ctx.current_word);
      if (result !== null && has(result)) break;
    }
    if (!result) return;
    var removed = take(ctx.current_word, result);
    ctx.removals.push(new Removal(ctx.current_word, result, removed, "DP"));
    ctx.current_word = result;
  }

  function removePlainPrefix(ctx) {
    var result = ctx.current_word.replace(/^(di|ke|se)/, "");
    if (result !== ctx.current_word) {
      ctx.removals.push(new Removal(ctx.current_word, result, take(ctx.current_word, result), "DP"));
      ctx.current_word = result;
    }
  }

  function particle(ctx) {
    var result = ctx.current_word.replace(/-*(lah|kah|tah|pun)$/, "");
    if (result !== ctx.current_word) {
      ctx.removals.push(new Removal(ctx.current_word, result, take(ctx.current_word, result), "P"));
      ctx.current_word = result;
    }
  }

  function possessive(ctx) {
    var result = ctx.current_word.replace(/-*(ku|mu|nya)$/, "");
    if (result !== ctx.current_word) {
      ctx.removals.push(new Removal(ctx.current_word, result, take(ctx.current_word, result), "PP"));
      ctx.current_word = result;
    }
  }

  function derivational(ctx) {
    var result = ctx.current_word.replace(/(is|isme|isasi|i|kan|an)$/, "");
    if (result !== ctx.current_word) {
      ctx.removals.push(new Removal(ctx.current_word, result, take(ctx.current_word, result), "DS"));
      ctx.current_word = result;
    }
  }

  function dontStemShort(ctx) {
    if (ctx.current_word.length <= 3) ctx.stopped = true;
  }

  function Context(word) {
    this.original_word = word;
    this.current_word = word;
    this.stopped = false;
    this.removals = [];
    this.result = "";
  }

  Context.prototype.acceptVisitors = function (visitors) {
    for (var i = 0; i < visitors.length; i++) {
      visitors[i](this);
      if (has(this.current_word)) return;
      if (this.stopped) return;
    }
  };

  Context.prototype.acceptPrefixVisitors = function (visitors) {
    var count = this.removals.length;
    for (var i = 0; i < visitors.length; i++) {
      visitors[i](this);
      if (has(this.current_word)) return;
      if (this.stopped) return;
      if (this.removals.length > count) return;
    }
  };

  Context.prototype.removePrefixes = function () {
    for (var i = 0; i < 3; i++) {
      this.acceptPrefixVisitors(PREFIX_VISITORS);
      if (has(this.current_word)) return;
    }
  };

  Context.prototype.removeSuffixes = function () {
    this.acceptVisitors([particle, possessive, derivational]);
  };

  Context.prototype.restorePrefix = function () {
    if (this.removals.length) this.current_word = this.removals[0].subject;
    for (var i = 0; i < this.removals.length; i++) {
      if (this.removals[i].affixType === "DP") {
        this.removals.splice(i, 1);
        i--;
      }
    }
  };

  Context.prototype.isSuffixRemoval = function (r) {
    return r.affixType === "DS" || r.affixType === "PP" || r.affixType === "P";
  };

  Context.prototype.loopPengembalianAkhiran = function () {
    this.restorePrefix();
    var removals = this.removals;
    var reversed = removals.slice().reverse();
    var currentWord = this.current_word;

    for (var i = 0; i < reversed.length; i++) {
      var removal = reversed[i];
      if (!this.isSuffixRemoval(removal)) continue;
      if (removal.removedPart === "kan") {
        this.current_word = removal.result + "k";
        this.removePrefixes();
        if (has(this.current_word)) return;
        this.current_word = removal.result + "kan";
      } else {
        this.current_word = removal.subject;
      }
      this.removePrefixes();
      if (has(this.current_word)) return;
      this.removals = removals;
      this.current_word = currentWord;
    }
  };

  Context.prototype.startStemmingProcess = function () {
    if (has(this.current_word)) return;
    this.acceptVisitors([dontStemShort]);
    if (has(this.current_word)) return;

    var cs = false;
    for (var i = 0; i < PRECEDENCE.length; i++) {
      if (PRECEDENCE[i].test(this.original_word)) { cs = true; break; }
    }
    if (cs) {
      this.removePrefixes();
      if (has(this.current_word)) return;
      this.removeSuffixes();
      if (has(this.current_word)) return;
      this.current_word = this.original_word;
      this.removals = [];
    }

    this.removeSuffixes();
    if (has(this.current_word)) return;
    this.removePrefixes();
    if (has(this.current_word)) return;
    this.loopPengembalianAkhiran();
  };

  Context.prototype.execute = function () {
    this.startStemmingProcess();
    this.result = has(this.current_word) ? this.current_word : this.original_word;
  };

  function isPlural(word) {
    var m = /^(.*)-(ku|mu|nya|lah|kah|tah|pun)$/.exec(word);
    if (m) return m[1].indexOf("-") !== -1;
    return word.indexOf("-") !== -1;
  }

  function stemSingular(word) {
    var ctx = new Context(word);
    ctx.execute();
    return ctx.result;
  }

  function stemPlural(plural) {
    var m = /^(.*)-(.*)$/.exec(plural);
    if (!m) return plural;
    var words = [m[1], m[2]];
    var suffix = words[1];
    var suffixes = ["ku", "mu", "nya", "lah", "kah", "tah", "pun"];
    var m2 = /^(.*)-(.*)$/.exec(words[0]);
    if (suffixes.indexOf(suffix) !== -1 && m2) {
      words[0] = m2[1];
      words[1] = m2[2] + "-" + suffix;
    }
    var r1 = stemSingular(words[0]);
    var r2 = stemSingular(words[1]);
    if (!has(words[1]) && r2 === words[1]) r2 = stemSingular("me" + words[1]);
    return r1 === r2 ? r1 : plural;
  }

  var stemCache = new Map();
  function stemWord(word) {
    if (word.indexOf("-") !== -1) return isPlural(word) ? stemPlural(word) : stemSingular(word);
    if (stemCache.has(word)) return stemCache.get(word);
    var r = stemSingular(word);
    stemCache.set(word, r);
    return r;
  }

  function bersihkan(text) {
    var t = String(text).toLowerCase();
    t = t.replace(/http\S+|www\.\S+/g, " ");
    t = t.replace(BOCORAN, " ");
    t = t.replace(/[^a-z\s]/g, " ");
    var kata = t.split(/\s+/).map(function (w) { return SLANG[w] || w; });
    kata = kata.filter(function (w) { return !STOP.has(w) && w.length > 2; });
    return kata.map(stemWord).join(" ");
  }

  /* ---- TF-IDF + LinearSVC ---- */
  var TERMS = window.MODEL_TERMS || [];
  var IDF = window.MODEL_IDF || [];
  var COEF = window.MODEL_COEF || [];
  var INTERCEPT = window.MODEL_INTERCEPT || 0;
  var VOCAB = new Map();
  for (var k = 0; k < TERMS.length; k++) VOCAB.set(TERMS[k], k);

  function predictHoaks(raw) {
    var cleaned = bersihkan(raw);
    var words = cleaned ? cleaned.split(" ") : [];
    if (words.length < 3) {
      return {
        label: "Teks terlalu pendek untuk dinilai", kelas: "ragu",
        yakin: null, sub: "", n_dikenal: null, ke_hoaks: [], ke_fakta: []
      };
    }

    var tokens = words.filter(function (w) { return w.length >= 2; });
    var counts = new Map();
    for (var i = 0; i < tokens.length; i++) {
      counts.set(tokens[i], (counts.get(tokens[i]) || 0) + 1);
      if (i + 1 < tokens.length) {
        var bigram = tokens[i] + " " + tokens[i + 1];
        counts.set(bigram, (counts.get(bigram) || 0) + 1);
      }
    }

    var vals = new Map();
    var norm2 = 0;
    counts.forEach(function (c, term) {
      var idx = VOCAB.get(term);
      if (idx === undefined) return;
      var v = c * IDF[idx];
      vals.set(idx, v);
      norm2 += v * v;
    });

    var norm = Math.sqrt(norm2);
    var skor = INTERCEPT;
    var kontribs = [];
    vals.forEach(function (v, idx) {
      var nv = norm > 0 ? v / norm : v;
      skor += nv * COEF[idx];
      kontribs.push({ term: TERMS[idx], k: nv * COEF[idx] });
    });

    var keHoaks = kontribs.filter(function (x) { return x.k > 0; })
      .sort(function (a, b) { return b.k - a.k; }).slice(0, 6)
      .map(function (x) { return x.term; });
    var keFakta = kontribs.filter(function (x) { return x.k < 0; })
      .sort(function (a, b) { return a.k - b.k; }).slice(0, 6)
      .map(function (x) { return x.term; });

    var yakin = Math.round((100 / (1 + Math.exp(-2 * Math.abs(skor)))) * 10) / 10;
    var arah = skor > 0 ? "HOAKS" : "FAKTA";
    var hasil;
    if (yakin < 65) {
      hasil = { label: "TIDAK YAKIN", kelas: "ragu", sub: "Condong ke " + arah };
    } else {
      hasil = { label: arah, kelas: arah.toLowerCase(), sub: "Prediksi model" };
    }
    hasil.yakin = yakin;
    hasil.n_dikenal = vals.size;
    hasil.ke_hoaks = keHoaks;
    hasil.ke_fakta = keFakta;
    hasil.cleaned = cleaned;
    return hasil;
  }

  window.predictHoaks = predictHoaks;
  window.bersihkanTeks = bersihkan;
})();
