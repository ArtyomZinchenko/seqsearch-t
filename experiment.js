/* Study 3 relocation experiments, browser version (jsPsych 8). One code base for both experiments;
 * config.js (written by build_web.py) says which experiment this copy is and where data go.
 * The trial lists trials/S001.json ... come from design.py (same displays as the lab version).
 *
 * URL parameters (index.html?...):
 *   id=abc123     SONA survey code (SONA adds it): used for the credit link and the file name
 *   subj=7        trial list 1..nLists (tests). Without it, DataPipe's condition assignment picks
 *                 the list (balanced over participants); if DataPipe is unreachable, a random list.
 *   lang=de|en    language (default de)
 *   quick=1       short test run (3 practice trials, blocks 1, 2, 61, 62 with 4 trials, 3 recognition)
 *   auto=1        tests only: simulated responses
 * Data: CSV, one row per trial (same columns as the lab version + online columns), uploaded to
 * DataPipe: a part file at every break (trials since the previous part) and the full file at the
 * end. Runs with subj= or quick= get the prefix TEST_. If the final upload fails, the participant
 * downloads the file and e-mails it. With a SONA id, the end page links to the SONA credit.
 * Shift+Esc aborts and downloads the data so far (tests).
 */
const CONF = window.EXP_CONFIG;
const P = new URLSearchParams(window.location.search);
const LANG = P.get("lang") === "en" ? "en" : "de";
const QUICK = P.get("quick") === "1";
const AUTO = P.get("auto") === "1";
const SONA_ID = (P.get("id") || "").replace(/[^A-Za-z0-9_-]/g, "");
const FROM_SONA = SONA_ID !== "" && SONA_ID !== "SURVEY_CODE";
const IS_TEST = P.has("subj") || QUICK || AUTO;

const COLS = ["experiment", "subj", "source", "lang", "age", "gender", "handedness", "key_mapping", "task",
  "block", "phase", "trial_in_block", "trial_index", "context", "context_id", "learn_tto", "moved",
  "syms", "letters", "places", "target_tto", "target_place", "digit", "response", "correct",
  "timeout", "rt", "item_durs", "frame_ms", "date",
  // online only
  "sona_id", "subj_source", "test_run", "window_w", "window_h", "fullscreen", "screen_w", "screen_h",
  "dpr", "user_agent", "start"];

const KEYNAME = { de: { ArrowUp: "OBEN", ArrowDown: "UNTEN" }, en: { ArrowUp: "UP", ArrowDown: "DOWN" } }[LANG];

const TXT = {
  de: {
    mobile: "<p>Dieses Experiment funktioniert nur an einem Computer mit Tastatur.<br>Bitte öffnen Sie den Link an einem Laptop oder PC.</p>",
    welcome: "<p><b>Willkommen!</b></p><p>Das Experiment dauert etwa <b>eine Stunde</b> (mit kurzen Pausen).</p>" +
      "<p>Bitte nehmen Sie an einem Computer mit Tastatur teil, in einer ruhigen Umgebung,<br>" +
      "und schließen Sie andere Programme und Browser-Tabs.</p>",
    start: "Weiter",
    demoTitle: "<p>Bitte machen Sie einige Angaben zu Ihrer Person.</p>",
    age: "Alter (Jahre)", gender: "Geschlecht", handed: "Händigkeit",
    genders: ["weiblich", "männlich", "divers", "keine Angabe"], hands: ["rechts", "links", "beidhändig"],
    fs: "<p>Das Experiment läuft im Vollbildmodus.</p><p>Klicken Sie auf „Weiter“, um ihn zu starten.</p>",
    fsLost: "<p>Der Vollbildmodus wurde beendet.</p><p>Bitte klicken Sie auf „Weiter“, um zum Vollbild zurückzukehren.</p>",
    instr: (k4, k5) => "<p>In jedem Durchgang erscheinen in den grauen Feldern nacheinander vier Buchstaben " +
      "und eine Ziffer (4 oder 5).</p><p>Ihre Aufgabe: Sobald die Ziffer erscheint, drücken Sie so schnell und so genau wie möglich<br>" +
      `bei <b>4</b> die Pfeiltaste <b>${k4}</b>,<br>bei <b>5</b> die Pfeiltaste <b>${k5}</b>.</p>` +
      "<p>Die Buchstaben können Sie ignorieren. Schauen Sie während des Durchgangs auf das Kreuz in der Mitte.</p>" +
      "<p>Zuerst kommen einige Übungsdurchgänge.</p><p>Drücken Sie die Leertaste, um zu beginnen.</p>",
    practiceEnd: (k4, k5) => `<p>Die Übung ist beendet.</p><p>Zur Erinnerung: 4 = Pfeiltaste <b>${k4}</b>, 5 = Pfeiltaste <b>${k5}</b>.</p>` +
      "<p>Drücken Sie die Leertaste, um das Experiment zu starten.</p>",
    break: (d, n) => `<p>Kurze Pause.</p><p>Sie haben ${d} von ${n} Abschnitten geschafft.</p><p>Drücken Sie die Leertaste, um weiterzumachen.</p>`,
    breakWait: (d, n) => `<p>Kurze Pause.</p><p>Sie haben ${d} von ${n} Abschnitten geschafft.</p><p>&nbsp;</p>`,
    wrong: "Falsch!",
    recog: "<p>Fast geschafft!</p><p>Ohne dass Sie es wussten, wurde die Hälfte der Buchstabenfolgen im Experiment " +
      "immer wieder gezeigt: einige Folgen haben Sie sehr oft gesehen.</p>" +
      "<p>Sie sehen jetzt 10 Folgen. Die Hälfte davon wurde wiederholt, die andere Hälfte ist neu.<br>" +
      "Schauen Sie jede Folge bis zum Ende an (keine Reaktion auf die Ziffer nötig).<br>" +
      "Drücken Sie danach <b>J</b>, wenn Sie glauben, die Folge schon gesehen zu haben, und <b>N</b>, wenn nicht.</p>" +
      "<p>Es gibt keine Zeitbegrenzung. Wenn Sie unsicher sind, raten Sie.</p><p>Drücken Sie die Leertaste, um zu beginnen.</p>",
    recogQ: "Schon gesehen?   J = ja    N = nein",
    saving: "<p>Die Daten werden gespeichert ... bitte warten und das Fenster nicht schließen.</p>",
    savedOk: "<p><b>Vielen Dank!</b> Ihre Daten wurden gespeichert.</p><p>Zur Sicherheit können Sie die Datei auch herunterladen:</p>",
    savedFail: (err, contact) => `<p><b>Die Daten konnten nicht automatisch gespeichert werden</b> (${err}).</p>` +
      `<p>Bitte laden Sie die Datei herunter und schicken Sie sie per E-Mail an ${contact}. Vielen Dank!</p>`,
    download: "Datei herunterladen", toSona: "Weiter zu SONA (Gutschrift)", closeWindow: "Danach können Sie das Fenster schließen.",
    experimenter: "die Versuchsleitung",
  },
  en: {
    mobile: "<p>This experiment only works on a computer with a keyboard.<br>Please open the link on a laptop or desktop computer.</p>",
    welcome: "<p><b>Welcome!</b></p><p>The experiment takes about <b>one hour</b> (with short breaks).</p>" +
      "<p>Please take part on a computer with a keyboard, in a quiet place,<br>and close other programs and browser tabs.</p>",
    start: "Continue",
    demoTitle: "<p>Please tell us a little about yourself.</p>",
    age: "Age (years)", gender: "Gender", handed: "Handedness",
    genders: ["female", "male", "diverse", "prefer not to say"], hands: ["right", "left", "both"],
    fs: "<p>The experiment runs in full-screen mode.</p><p>Click “Continue” to switch to full screen.</p>",
    fsLost: "<p>Full-screen mode was left.</p><p>Please click “Continue” to return to full screen.</p>",
    instr: (k4, k5) => "<p>On every trial, four letters and one digit (4 or 5) appear one after another in the grey squares.</p>" +
      "<p>Your task: as soon as the digit appears, press as quickly and accurately as possible<br>" +
      `the <b>${k4}</b> arrow key for <b>4</b>,<br>the <b>${k5}</b> arrow key for <b>5</b>.</p>` +
      "<p>You can ignore the letters. Keep your eyes on the cross in the centre during the trial.</p>" +
      "<p>First, there are a few practice trials.</p><p>Press SPACE to begin.</p>",
    practiceEnd: (k4, k5) => `<p>Practice is over.</p><p>Reminder: 4 = <b>${k4}</b> arrow, 5 = <b>${k5}</b> arrow.</p>` +
      "<p>Press SPACE to start the experiment.</p>",
    break: (d, n) => `<p>Take a short break.</p><p>You have completed ${d} of ${n} parts.</p><p>Press SPACE to continue.</p>`,
    breakWait: (d, n) => `<p>Take a short break.</p><p>You have completed ${d} of ${n} parts.</p><p>&nbsp;</p>`,
    wrong: "Wrong!",
    recog: "<p>We are almost done.</p><p>Unknown to you, half of the letter sequences in this experiment were repeated " +
      "again and again: you saw some sequences very many times.</p>" +
      "<p>You will now see 10 sequences. Half of them were repeated, the other half are new.<br>" +
      "Please watch each sequence to the end (no response to the digit is needed).<br>" +
      "Then press <b>Y</b> if you think you saw the sequence before, and <b>N</b> if you did not.</p>" +
      "<p>There is no time limit. If you are unsure, please guess.</p><p>Press SPACE to begin.</p>",
    recogQ: "Seen before?   Y = yes    N = no",
    saving: "<p>Saving the data ... please wait and do not close the window.</p>",
    savedOk: "<p><b>Thank you!</b> Your data have been saved.</p><p>You can also download a copy:</p>",
    savedFail: (err, contact) => `<p><b>The data could not be saved automatically</b> (${err}).</p>` +
      `<p>Please download the file and send it by e-mail to ${contact}. Thank you!</p>`,
    download: "Download file", toSona: "Continue to SONA (credit)", closeWindow: "You can then close the window.",
    experimenter: "the experimenter",
  },
}[LANG];

let design = null, SUBJ = null, SUBJ_SOURCE = "", DEMO = { age: "", gender: "", handedness: "" };

async function assignSubject() {
  const s = parseInt(P.get("subj") || "", 10);
  if (s > 0) { SUBJ = s; SUBJ_SOURCE = "url"; return; }
  try {
    const r = await fetch("https://pipe.jspsych.org/api/condition/", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ experimentID: CONF.datapipeId }) });
    const j = await r.json();
    if (r.ok && typeof j.condition === "number") {
      SUBJ = (j.condition % CONF.nLists) + 1; SUBJ_SOURCE = "datapipe"; return;
    }
    SUBJ_SOURCE = "random (datapipe error: " + (j.error || r.status) + ")";
  } catch (e) { SUBJ_SOURCE = "random (datapipe unreachable)"; }
  SUBJ = 1 + Math.floor(Math.random() * CONF.nLists);
}

const pad = (n) => String(n).padStart(3, "0");
const stamp = () => {
  const d = new Date(), z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
};
const START_STAMP = stamp();
const fileBase = () => `${IS_TEST ? "TEST_" : ""}${CONF.experiment}_S${pad(SUBJ)}${FROM_SONA ? "_" + SONA_ID : ""}_${START_STAMP}`;

// ------------------------------------------------------------------ data as CSV (one row per trial)
function csvCell(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(rows) {
  // trial_index in the CSV = the design's index (jsPsych's own trial_index is used for part files)
  return [COLS.join(",")].concat(rows.map((r) => COLS.map((c) => csvCell(c === "trial_index" ? r.trial_index_design : r[c])).join(","))).join("\n") + "\n";
}
const trialRows = (filterFn) => jsPsych.data.get().filter({ trial_type: "seq-trial" }).filterCustom(filterFn || (() => true)).values();

// ------------------------------------------------------------------ saving (DataPipe)
function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// base64 route (part files): does not count toward DataPipe's session limit and is not validated;
// the final file goes through /api/data/ (one counted submission per participant).
async function uploadToDataPipe(text, name, base64 = false) {
  let lastError = "";
  const url = base64 ? "https://pipe.jspsych.org/api/base64/" : "https://pipe.jspsych.org/api/data/";
  const payload = base64 ? toBase64(text) : text;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ experimentID: CONF.datapipeId, filename: name, data: payload }) });
      if (r.status === 201 || r.status === 202) return { ok: true };
      let j = {};
      try { j = await r.json(); } catch (e) { /* no JSON body */ }
      if (j.error === "FILE_EXISTS") return { ok: true };
      lastError = j.error || ("HTTP " + r.status);
      if (["DATA_COLLECTION_NOT_ACTIVE", "SESSION_LIMIT_REACHED", "INVALID_DATA",
        "MISSING_PARAMETER", "INVALID_EXPERIMENT_ID"].includes(j.error)) break;
    } catch (e) { lastError = String(e); }
    await new Promise((res) => setTimeout(res, 2000 * attempt));
  }
  return { ok: false, error: lastError };
}

let lastSavedIndex = -1, partNo = 0;
function savePart() {
  if (!CONF.datapipeId || AUTO) return;
  const rows = trialRows((t) => t.trial_index > lastSavedIndex);
  if (!rows.length) return;
  lastSavedIndex = rows[rows.length - 1].trial_index;
  partNo += 1;
  const name = `${fileBase()}_part${String(partNo).padStart(2, "0")}.csv`;
  uploadToDataPipe(toCSV(rows), name, true).then((r) => { if (!r.ok) console.warn("part upload failed", name, r.error); });
}

let warnOnLeave = true;
window.addEventListener("beforeunload", (e) => { if (warnOnLeave && !IS_TEST) { e.preventDefault(); e.returnValue = ""; } });

class SavePlugin {
  constructor(jsPsych) { this.jsPsych = jsPsych; }
  async trial(el) {
    el.innerHTML = `<div class="msg">${TXT.saving}</div>`;
    const text = toCSV(trialRows());
    const name = `${fileBase()}_full.csv`;
    const res = CONF.datapipeId && !AUTO ? await uploadToDataPipe(text, name) : { ok: false, error: "no upload (test)" };
    warnOnLeave = false;
    window.__done = { ok: res.ok, error: res.error || "", name: name, csv: text };   // for automated tests
    const link = `<a class="jspsych-btn" download="${name}" href="${URL.createObjectURL(new Blob([text], { type: "text/csv" }))}">${TXT.download}</a>`;
    const credit = FROM_SONA && CONF.sonaCompletionUrl ? CONF.sonaCompletionUrl + encodeURIComponent(SONA_ID) : null;
    const creditHtml = credit ? `<p><a class="jspsych-btn" href="${credit}">${TXT.toSona}</a></p>` : `<p>${TXT.closeWindow}</p>`;
    el.innerHTML = `<div class="msg">` + (res.ok ? `${TXT.savedOk}<p>${link}</p>${creditHtml}`
      : `${TXT.savedFail(res.error, CONF.contact || TXT.experimenter)}<p>${link}</p>${creditHtml}`) + `</div>`;
    await new Promise(() => {});
  }
}
SavePlugin.info = { name: "save-data", version: "1.0.0", parameters: {}, data: {} };

const jsPsych = initJsPsych({});

// ------------------------------------------------------------------ timeline helpers
function message(html, extra = {}) {
  return Object.assign({ type: jsPsychHtmlKeyboardResponse, stimulus: `<div class="msg">${html}</div>`, choices: [" "] }, extra);
}
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function fullscreenTrial(html) {
  return { type: jsPsychFullscreen, fullscreen_mode: true, message: `<div class="msg">${html}</div>`,
    button_label: TXT.start };
}
function fullscreenGuard() {
  return { timeline: [fullscreenTrial(TXT.fsLost)], conditional_function: () => !AUTO && !isFullscreen() };
}

function seqTrial(T) {
  const km = design.KeyMapping === "A" ? { 4: "ArrowUp", 5: "ArrowDown" } : { 4: "ArrowDown", 5: "ArrowUp" };
  const t = {
    type: jsPsychSeqTrial, trial_info: T, mode: T.Task === "recog" ? "recog" : "search", stim: design.Stim,
    keymap: km, yes_keys: LANG === "de" ? ["j"] : ["y", "z"], no_keys: ["n"], text_wrong: TXT.wrong,
    text_question: TXT.recogQ, autopilot: AUTO,
    data: {
      experiment: CONF.experiment, subj: SUBJ, source: "online", lang: LANG, key_mapping: design.KeyMapping,
      task: T.Task, block: T.Block, phase: T.Phase, trial_in_block: T.TrialInBlock, trial_index_design: T.TrialIndex,
      context: T.Context, context_id: T.ContextID, learn_tto: T.LearnTTO, moved: T.Moved,
      syms: T.Syms.join(""), letters: T.Letters, places: T.Places.join(" "), target_tto: T.TargetTTO,
      target_place: T.TargetPlace, digit: T.Digit,
    },
    on_finish: (d) => {
      Object.assign(d, DEMO);
      d.date = new Date().toISOString().replace("T", " ").slice(0, 19);
    },
  };
  return { timeline: [fullscreenGuard(), t] };
}

function buildTimeline() {
  const km = design.KeyMapping === "A" ? ["ArrowUp", "ArrowDown"] : ["ArrowDown", "ArrowUp"];
  const k4 = KEYNAME[km[0]], k5 = KEYNAME[km[1]];
  const tl = [];
  if (!AUTO) {
    tl.push({ type: jsPsychHtmlButtonResponse, stimulus: `<div class="msg">${TXT.welcome}</div>`, choices: [TXT.start] });
    const opt = (arr) => arr.map((g) => `<option value="${g}">${g}</option>`).join("");
    tl.push({
      type: jsPsychSurveyHtmlForm, preamble: TXT.demoTitle, button_label: TXT.start,
      html: `<p style="text-align:left">${TXT.age}: <input name="age" type="number" min="16" max="99" required></p>` +
        `<p style="text-align:left">${TXT.gender}: <select name="gender" required><option value=""></option>${opt(TXT.genders)}</select></p>` +
        `<p style="text-align:left">${TXT.handed}: <select name="handedness" required><option value=""></option>${opt(TXT.hands)}</select></p>`,
      on_finish: (d) => { DEMO = { age: d.response.age, gender: d.response.gender, handedness: d.response.handedness }; },
    });
    tl.push(fullscreenTrial(TXT.fs));
  }
  tl.push(message(TXT.instr(k4, k5)));
  (QUICK ? design.Practice.slice(0, 3) : design.Practice).forEach((T) => tl.push(seqTrial(T)));
  tl.push(message(TXT.practiceEnd(k4, k5)));

  const nB = design.NLearn + design.NReloc, every = design.BreakEvery, nParts = nB / every;
  let blocks = [];
  for (let b = 1; b <= nB; b++) blocks.push(b);
  if (QUICK) blocks = [1, 2, design.NLearn + 1, design.NLearn + 2];
  blocks.forEach((b, i) => {
    let trials = design.Main.filter((T) => T.Block === b);
    if (QUICK) trials = trials.slice(0, 4);
    trials.forEach((T) => tl.push(seqTrial(T)));
    if (b % every === 0 && b < nB && i < blocks.length - 1) {
      tl.push(message(TXT.breakWait(b / every, nParts), { choices: "NO_KEYS", trial_duration: design.Stim.minBreak * 1000,
        on_start: savePart }));
      tl.push(message(TXT.break(b / every, nParts), AUTO ? { trial_duration: 100 } : {}));
    }
  });
  tl.push(message(TXT.recog, { on_start: savePart }));
  (QUICK ? design.Recog.slice(0, 3) : design.Recog).forEach((T) => tl.push(seqTrial(T)));
  tl.push({ timeline: [{ type: jsPsychFullscreen, fullscreen_mode: false, delay_after: 0 }], conditional_function: isFullscreen });
  tl.push({ type: SavePlugin });
  if (AUTO) tl.forEach((t) => { if (t.type === jsPsychHtmlKeyboardResponse && t.choices !== "NO_KEYS") t.trial_duration = 50; });
  return tl;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.shiftKey) {
    const text = toCSV(trialRows());
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = `${fileBase()}_aborted.csv`;
    a.click();
    jsPsych.abortExperiment("Aborted (Shift+Esc), data saved.");
  }
});

(async () => {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    document.body.innerHTML = `<div class="msg" style="margin:40px auto">${TXT.mobile}</div>`;
    return;
  }
  await assignSubject();
  const r = await fetch(`trials/S${pad(SUBJ)}.json`);
  if (!r.ok) {
    document.body.innerHTML = `<p style="color:#ddd">No trial list for participant ${SUBJ} (trials/S${pad(SUBJ)}.json).</p>`;
    return;
  }
  design = await r.json();
  if (design.Experiment !== CONF.experiment) {
    document.body.innerHTML = `<p style="color:#ddd">Trial list / experiment mismatch.</p>`;
    return;
  }
  jsPsych.data.addProperties({ sona_id: FROM_SONA ? SONA_ID : "", subj_source: SUBJ_SOURCE, test_run: IS_TEST ? 1 : 0,
    screen_w: screen.width, screen_h: screen.height, dpr: window.devicePixelRatio, user_agent: navigator.userAgent,
    start: START_STAMP });
  window.__state = { subj: SUBJ, source: SUBJ_SOURCE };
  jsPsych.run(buildTimeline());
})();
