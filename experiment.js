/* Study 3 relocation experiments (STSLS3), browser version (jsPsych 8). One code base for both
 * experiments; config.js (written by build_web.py) says which experiment this copy is.
 * The trial lists trials/S001.json ... S048.json come from design.py (same displays as the lab version).
 *
 * URL parameters (index.html?id=<SONA code>&...):
 *   id=abc123     SONA survey code (SONA adds it): used for the credit link and the file name
 *   (none)        participant number from the assignment service (Apps Script, ../assign_apps_script.gs,
 *                 URL in index.html): the lowest number neither completed nor held by a session started
 *                 in the last 2 h; list = (participant - 1) mod 48 + 1. The number is confirmed only after
 *                 DataPipe has saved the full file, so completed participants are numbered 1, 2, 3, ...
 *                 without gaps. Without a service URL: DataPipe's condition counter (leaves gaps).
 *                 If both fail: random list, participant "xxx".
 *   subj=7        tests: trial list 7 (= participant 7); no number is used up. The file gets TEST_.
 *   list=17&p=101 refill: list 17, participant 101, a real run (uploads), no assignment call.
 *                 check_lists.py prints these links.
 *   lang=de|en    language; without it the participant chooses on the first page
 *   demo=1        visitor demo: short, random list, no consent/info form, nothing saved or sent
 *   quick=1       short test run (3 practice trials, blocks 1, 5, 61, 65 with 4 trials, 3 recognition)
 *   auto=1        simulated responses (tests only; nothing is uploaded)
 *   testassign=1  headless tests only (with script.google.com and pipe.jspsych.org intercepted): lets a
 *                 quick run use the assignment service. Otherwise test runs never draw a number.
 * Flow: language -> information/consent -> info form -> fullscreen -> instructions -> 10 practice
 * trials -> 120 blocks (break with feedback every 5) -> recognition -> upload -> end page.
 * Data: only complete data sets. One JSON file at the end (jsPsych data, every row), no part files:
 * STSLS3_<experiment>_P001_L001_<SONA code>_<time>_full.json; test runs get the prefix TEST_.
 * web_to_tsv.py converts it into the lab version's TSV. If the upload fails, the participant
 * downloads the file and e-mails it. The contact e-mail is set only in contact.js.
 * Shift+Esc aborts and downloads the data so far (tests).
 */
const CONF = window.EXP_CONFIG;
const P = new URLSearchParams(window.location.search);
let LANG = ["de", "en"].includes(P.get("lang")) ? P.get("lang") : null;   // null: participant chooses
const DEMO = P.get("demo") === "1";
const QUICK = P.get("quick") === "1" || DEMO;
const AUTO = P.get("auto") === "1";
const SONA_ID = (P.get("id") || "").replace(/[^A-Za-z0-9_-]/g, "");
const FROM_SONA = SONA_ID !== "" && SONA_ID !== "SURVEY_CODE";
const IS_TEST = P.has("subj") || QUICK || AUTO;
const UPLOAD = !!CONF.datapipeId && !AUTO && !DEMO;     // simulated runs and the demo never upload
const DRAW_NUMBER = UPLOAD && (!IS_TEST || P.get("testassign") === "1");   // test runs never use up a number
const ASSIGN_URL = window.STUDY_ASSIGN_URL || "";
const CONTACT = window.STUDY_CONTACT || "";
const STUDY = "STSLS3_" + CONF.experiment;
const ACC_WARNING = 85;          // % correct since the previous break; below: the break asks for more care

const KEYNAMES = { de: { ArrowUp: "OBEN", ArrowDown: "UNTEN" }, en: { ArrowUp: "UP", ArrowDown: "DOWN" } };

const TXTS = {
  de: {
    mobile: "<p>Vielen Dank für Ihr Interesse an unserer Studie!</p><p>Eine Teilnahme ist leider nur an einem <b>Computer oder Laptop mit Maus (bzw. Touchpad) und Tastatur</b> möglich, " +
      "nicht mit einem Smartphone oder Tablet. Bitte öffnen Sie den Link noch einmal an einem Computer.</p><p>Es wurden keine Daten gespeichert.</p>",
    consent: (mail) => "<div class='left'><h2>Teilnahmeinformation und Einverständnis</h2>" +
      "<p><b>Worum geht es?</b> In dieser Studie untersuchen wir, wie schnell und genau Menschen auf visuelle Reize reagieren, " +
      "die kurz nacheinander an verschiedenen Orten auf dem Bildschirm erscheinen. Sie sehen in jedem Durchgang einige Buchstaben " +
      "und eine Ziffer und geben per Pfeiltaste an, welche Ziffer erschienen ist. Die genaue Anleitung folgt.</p>" +
      "<p><b>Dauer:</b> etwa <b>60–75 Minuten</b>, mit kurzen Pausen.</p>" +
      "<p class='notice'>Die Pausen sind zeitlich begrenzt: nach je 5 Blöcken höchstens 1 Minute, nach je 20 Blöcken eine längere Pause von höchstens 3 Minuten. Danach geht das Experiment automatisch weiter. Sie können jede Pause auch früher beenden, indem Sie einfach die Leertaste drücken. Bitte planen Sie die Zeit ohne Unterbrechungen ein.</p>" +
      "<p class='box-green'><b>Genauigkeit:</b> Bitte arbeiten Sie während des gesamten Experiments <b>konzentriert und so genau wie möglich</b>. " +
      "Ihre Daten sind für uns nur verwertbar, wenn Sie die Aufgabe ernsthaft bearbeiten. " +
      "<b>Wir prüfen Genauigkeit und Reaktionszeiten jedes Datensatzes.</b></p>" +
      "<p><b>Versuchspersonenstunden:</b> Die Gutschrift erfolgt <b>nur bei vollständiger Teilnahme</b>, also wenn Sie das Experiment " +
      "bis zum Ende durchführen und Ihr vollständiger Datensatz gespeichert wurde. Sie erhalten sie am Ende über den Knopf „Weiter zu SONA“.</p>" +
      "<p><b>Freiwilligkeit:</b> Die Teilnahme ist freiwillig. Sie können jederzeit ohne Angabe von Gründen abbrechen, " +
      "indem Sie das Browserfenster schließen (dann allerdings ohne Gutschrift).</p>" +
      "<p><b>Daten:</b> Gespeichert werden Ihre Tastendrücke und Reaktionszeiten, Alter, Geschlecht, Händigkeit sowie technische Angaben " +
      "zu Browser und Bildschirm, ohne Namen (nur mit Ihrem SONA-Code). Die Daten werden erst <b>am Ende</b> übertragen. " +
      "<b>Bitte laden Sie am Ende zusätzlich die angebotene Datendatei herunter und bewahren Sie sie auf, bis Ihnen die Teilnahme " +
      "gutgeschrieben wurde</b>, damit bei einem Übertragungsfehler nichts verloren geht.</p>" +
      "<p class='box-yellow'><b>Voraussetzungen:</b> ein Computer oder Laptop mit Tastatur (kein Tablet oder Smartphone), ein ruhiger Raum ohne Unterbrechungen. " +
      "Bitte schalten Sie Ihr Handy stumm und schließen Sie andere Programme. Bitte nehmen Sie nur einmal teil.</p>" +
      `<p><b>Kontakt</b> bei Fragen oder Problemen: ${mail}</p></div>`,
    consentCheck: "Ich habe die Informationen gelesen und bin mit der Teilnahme einverstanden.",
    info: "<p>Bitte machen Sie ein paar Angaben zu Ihrer Person.</p>",
    age: "Alter (Jahre)", gender: "Geschlecht", genderOpts: [["F", "weiblich"], ["M", "männlich"], ["D", "divers"]],
    hand: "Händigkeit", handOpts: [["R", "rechts"], ["L", "links"]], next: "Weiter",
    fs: "<p>Das Experiment läuft im Vollbildmodus.</p><p>Klicken Sie auf „Weiter“, um ihn zu starten.</p>",
    distance: "<p>Bitte setzen Sie sich für das ganze Experiment etwa <b>70 cm</b> (etwa eine Armlänge) " +
      "vom Bildschirm entfernt hin und bleiben Sie möglichst so sitzen.</p><p>Drücken Sie die Leertaste, um fortzufahren.</p>",
    fsLost: "<p>Der Vollbildmodus wurde beendet.</p><p>Bitte klicken Sie auf „Weiter“, um zum Vollbild zurückzukehren.</p>",
    instr: (k4, k5) => "<p><b>Anleitung</b></p><p>In jedem Durchgang erscheinen in den grauen Feldern nacheinander vier Buchstaben " +
      "und eine Ziffer (4 oder 5).</p><p>Ihre Aufgabe: Sobald die Ziffer erscheint, drücken Sie so schnell und so genau wie möglich<br>" +
      `bei <b>4</b> die Pfeiltaste <b>${k4}</b>,<br>bei <b>5</b> die Pfeiltaste <b>${k5}</b>.</p>` +
      "<p>Die Buchstaben können Sie ignorieren. Schauen Sie während des Durchgangs auf das Kreuz in der Mitte.</p>" +
      "<p>Bitte arbeiten Sie während des gesamten Experiments <b>konzentriert und so genau wie möglich</b>. " +
      "Ihre Daten sind für uns nur verwertbar, wenn Sie die Aufgabe ernsthaft bearbeiten. Wir prüfen Genauigkeit und Reaktionszeiten jedes Datensatzes.</p>" +
      "<p>Bitte bleiben Sie im Vollbildmodus und wechseln Sie nicht in andere Fenster. Pausen sind nur in den vorgesehenen Pausen möglich.</p>" +
      "<p class='notice'>WICHTIG – Die Pausen sind zeitlich begrenzt:<br>nach je 5 Blöcken eine kurze Pause von höchstens <u>1 Minute</u>,<br>" +
      "nach je 20 Blöcken eine längere Pause von höchstens <u>3 Minuten</u>.<br>Ein Countdown zeigt die verbleibende Zeit. " +
      "Danach geht das Experiment <u>automatisch</u> weiter.<br>Wenn Sie früher weitermachen möchten, drücken Sie einfach die <u>Leertaste</u>.<br>Bitte bleiben Sie auch in den Pausen am Platz.</p>" +
      "<p>Zuerst folgen einige Übungsdurchgänge. Drücken Sie die Leertaste, um die Übung zu starten.</p>",
    practiceEnd: (k4, k5, n) => `<p>Die Übung ist beendet.</p><p>Zur Erinnerung: 4 = Pfeiltaste <b>${k4}</b>, 5 = Pfeiltaste <b>${k5}</b>.</p>` +
      `<p>Jetzt beginnt das eigentliche Experiment: ${n} kurze Blöcke mit regelmäßigen Pausen (insgesamt etwa 55 Minuten).</p>` +
      "<p class='notice'>Zur Erinnerung: Pausen dauern höchstens 1 Minute, nach je 20 Blöcken höchstens 3 Minuten. Danach geht es automatisch weiter. Mit der Leertaste können Sie eine Pause jederzeit früher beenden.</p>" +
      "<p>Bitte bleiben Sie bis zum Ende <b>konzentriert</b> und antworten Sie so schnell und so genau wie möglich.</p>" +
      "<p>Drücken Sie die Leertaste, um zu beginnen.</p>",
    breakHead: (d, n, long) => `<p>${long ? "Längere Pause (höchstens 3 Minuten)." : "Kurze Pause (höchstens 1 Minute). Nach je 20 Blöcken gibt es eine längere Pause (höchstens 3 Minuten)."}</p><p>Sie haben Abschnitt ${d} von ${n} geschafft.</p>`,
    breakLeft: "Das Experiment geht automatisch weiter in:",
    breakSoon: "<p class='notice'>Gleich geht es weiter! Bitte legen Sie die Finger auf die Pfeiltasten.</p>",
    breakStats: (acc, rt) => `<p>Richtig: ${acc} %&nbsp;&nbsp;&nbsp;&nbsp;Mittlere Reaktionszeit: ${rt} ms</p>`,
    breakWarn: "<p class='warn'>In diesem Abschnitt waren Sie weniger genau. Bitte achten Sie wieder genau darauf, welche Ziffer (4 oder 5) erscheint.</p>",
    breakWait: "<p>&nbsp;</p>",
    breakGo: "<p>Wenn Sie bereit sind, drücken Sie einfach die <b>Leertaste</b>, um die Pause früher zu beenden.</p>",
    wrong: "Falsch!",
    recog: "<p>Fast geschafft!</p><p>Ohne dass Sie es wussten, wurde die Hälfte der Buchstabenfolgen im Experiment " +
      "immer wieder gezeigt: einige Folgen haben Sie sehr oft gesehen.</p>" +
      "<p>Sie sehen jetzt 10 Folgen. Die Hälfte davon wurde wiederholt, die andere Hälfte ist neu.<br>" +
      "Schauen Sie jede Folge bis zum Ende an (keine Reaktion auf die Ziffer nötig).<br>" +
      "Drücken Sie danach <b>J</b>, wenn Sie glauben, die Folge schon gesehen zu haben, und <b>N</b>, wenn nicht.</p>" +
      "<p>Es gibt keine Zeitbegrenzung. Wenn Sie unsicher sind, raten Sie.</p><p>Drücken Sie die Leertaste, um zu beginnen.</p>",
    recogQ: "Schon gesehen?   J = ja    N = nein",
    demoEnd: "<h2>Ende der Demo</h2><p>Das war eine kurze Demo-Version. Es wurden keine Daten gespeichert oder übertragen.</p>" +
      "<p>Sie können das Fenster jetzt schließen.</p>",
    saving: "<p>Der letzte Teil ist beendet. Vielen Dank!</p><p>Die Daten werden gespeichert, bitte warten und das Fenster nicht schließen …</p>",
    savedOk: "<h2>Vielen Dank für Ihre Teilnahme!</h2><p>Ihre Daten wurden erfolgreich übertragen.</p>" +
      "<p><b>Bitte laden Sie zur Sicherheit noch die Datendatei herunter und bewahren Sie sie auf, bis Ihnen die Teilnahme gutgeschrieben wurde:</b></p>",
    savedFail: (err, mail) => `<h2>Vielen Dank für Ihre Teilnahme!</h2><p>Leider konnten die Daten nicht automatisch gespeichert werden (${err}).</p>` +
      `<p><b>Bitte laden Sie die Datei herunter und schicken Sie sie per E-Mail an: ${mail}</b></p>`,
    download: "Datei herunterladen", toSona: "Weiter zu SONA (Gutschrift)", closeWindow: "Danach können Sie das Fenster schließen.",
    then: "Danach (für die Gutschrift bitte unbedingt klicken):",
    experimenter: "die Versuchsleitung",
  },
  en: {
    mobile: "<p>Thank you for your interest in our study!</p><p>Unfortunately, you can only take part on a <b>computer or laptop with a mouse (or touchpad) and keyboard</b>, " +
      "not on a smartphone or tablet. Please open the link again on a computer.</p><p>No data have been saved.</p>",
    consent: (mail) => "<div class='left'><h2>Participant information and consent</h2>" +
      "<p><b>What is this about?</b> In this study we examine how quickly and accurately people respond to visual stimuli that " +
      "appear briefly, one after another, at different places on the screen. On each trial you will see some letters and a digit " +
      "and indicate with an arrow key which digit appeared. Detailed instructions follow.</p>" +
      "<p><b>Duration:</b> about <b>60–75 minutes</b>, with short breaks.</p>" +
      "<p class='notice'>The breaks are time-limited: at most 1 minute after every 5 blocks, and a longer break of at most 3 minutes after every 20 blocks. After that the experiment continues automatically. You can also end any break earlier by simply pressing the space bar. Please plan this time without interruptions.</p>" +
      "<p class='box-green'><b>Accuracy:</b> Please stay <b>focused and respond as accurately as possible</b> throughout the experiment. " +
      "Your data are only usable if you take the task seriously. <b>We check the accuracy and response times of every data set.</b></p>" +
      "<p><b>Credit:</b> Credit is granted <b>only for complete participation</b>, i.e. if you finish the experiment and your complete " +
      "data set has been saved. You receive it at the end via the button “Continue to SONA”.</p>" +
      "<p><b>Voluntary participation:</b> Participation is voluntary. You can stop at any time without giving reasons by closing " +
      "the browser window (but then without credit).</p>" +
      "<p><b>Data:</b> We store your key presses and response times, age, gender, handedness and technical details of your browser " +
      "and screen, without your name (only with your SONA code). The data are sent only <b>at the end</b>. " +
      "<b>Please also download the data file offered at the end and keep it until your participation has been credited</b>, " +
      "so that nothing is lost if the transfer fails.</p>" +
      "<p class='box-yellow'><b>Requirements:</b> a computer or laptop with a keyboard (no tablet or smartphone) and a quiet room without interruptions. " +
      "Please silence your phone and close other programs. Please take part only once.</p>" +
      `<p><b>Contact</b> for questions or problems: ${mail}</p></div>`,
    consentCheck: "I have read the information and agree to take part.",
    info: "<p>Please tell us a few things about yourself.</p>",
    age: "Age (years)", gender: "Gender", genderOpts: [["F", "female"], ["M", "male"], ["D", "diverse"]],
    hand: "Handedness", handOpts: [["R", "right"], ["L", "left"]], next: "Continue",
    fs: "<p>The experiment runs in full-screen mode.</p><p>Click “Continue” to switch to full screen.</p>",
    distance: "<p>Please sit about <b>70 cm</b> (about an arm's length) from the screen for the whole experiment " +
      "and try to stay in that position.</p><p>Press SPACE to continue.</p>",
    fsLost: "<p>Full-screen mode was left.</p><p>Please click “Continue” to return to full screen.</p>",
    instr: (k4, k5) => "<p><b>Instructions</b></p><p>On every trial, four letters and one digit (4 or 5) appear one after another in the grey squares.</p>" +
      "<p>Your task: as soon as the digit appears, press as quickly and accurately as possible<br>" +
      `the <b>${k4}</b> arrow key for <b>4</b>,<br>the <b>${k5}</b> arrow key for <b>5</b>.</p>` +
      "<p>You can ignore the letters. Keep your eyes on the cross in the centre during the trial.</p>" +
      "<p>Please stay <b>focused and respond as accurately as possible</b> throughout the experiment. " +
      "Your data are only usable if you take the task seriously. We check the accuracy and response times of every data set.</p>" +
      "<p>Please stay in full-screen mode and do not switch to other windows. Breaks are only possible during the scheduled breaks.</p>" +
      "<p class='notice'>IMPORTANT – the breaks are time-limited:<br>a short break of at most <u>1 minute</u> after every 5 blocks,<br>" +
      "a longer break of at most <u>3 minutes</u> after every 20 blocks.<br>A countdown shows the time left. " +
      "After that the experiment continues <u>automatically</u>.<br>If you want to continue earlier, simply press the <u>SPACE bar</u>.<br>Please stay at your computer during the breaks.</p>" +
      "<p>First, there are a few practice trials. Press SPACE to start the practice.</p>",
    practiceEnd: (k4, k5, n) => `<p>The practice is over.</p><p>Reminder: 4 = <b>${k4}</b> arrow, 5 = <b>${k5}</b> arrow.</p>` +
      `<p>The experiment starts now: ${n} short blocks with regular breaks (about 55 minutes in total).</p>` +
      "<p class='notice'>Reminder: breaks last at most 1 minute, and at most 3 minutes after every 20 blocks. After that the experiment continues automatically. You can end any break earlier with the SPACE bar.</p>" +
      "<p>Please stay <b>focused</b> until the end and respond as quickly and as accurately as possible.</p>" +
      "<p>Press SPACE to begin.</p>",
    breakHead: (d, n, long) => `<p>${long ? "Longer break (at most 3 minutes)." : "Short break (at most 1 minute). A longer break (at most 3 minutes) follows every 20 blocks."}</p><p>You have completed part ${d} of ${n}.</p>`,
    breakLeft: "The experiment continues automatically in:",
    breakSoon: "<p class='notice'>Starting again soon! Please put your fingers on the arrow keys.</p>",
    breakStats: (acc, rt) => `<p>Correct: ${acc} %&nbsp;&nbsp;&nbsp;&nbsp;Mean response time: ${rt} ms</p>`,
    breakWarn: "<p class='warn'>You were less accurate in this part. Please pay close attention again to which digit (4 or 5) appears.</p>",
    breakWait: "<p>&nbsp;</p>",
    breakGo: "<p>When you are ready, simply press <b>SPACE</b> to end the break early.</p>",
    wrong: "Wrong!",
    recog: "<p>We are almost done.</p><p>Unknown to you, half of the letter sequences in this experiment were repeated " +
      "again and again: you saw some sequences very many times.</p>" +
      "<p>You will now see 10 sequences. Half of them were repeated, the other half are new.<br>" +
      "Please watch each sequence to the end (no response to the digit is needed).<br>" +
      "Then press <b>Y</b> if you think you saw the sequence before, and <b>N</b> if you did not.</p>" +
      "<p>There is no time limit. If you are unsure, please guess.</p><p>Press SPACE to begin.</p>",
    recogQ: "Seen before?   Y = yes    N = no",
    demoEnd: "<h2>End of the demo</h2><p>This was a short demo version. No data were saved or sent.</p>" +
      "<p>You can close the window now.</p>",
    saving: "<p>The last part is finished. Thank you very much!</p><p>Your data are being saved, please wait and do not close the window …</p>",
    savedOk: "<h2>Thank you for taking part!</h2><p>Your data have been transferred.</p>" +
      "<p><b>Please also download the data file as a backup and keep it until your participation has been credited:</b></p>",
    savedFail: (err, mail) => `<h2>Thank you for taking part!</h2><p>Unfortunately the data could not be saved automatically (${err}).</p>` +
      `<p><b>Please download the file and send it by e-mail to: ${mail}</b></p>`,
    download: "Download file", toSona: "Continue to SONA (credit)", closeWindow: "You can then close the window.",
    then: "Then (please be sure to click, to receive your credit):",
    experimenter: "the experimenter",
  },
};
let TXT = TXTS.de, KEYNAME = KEYNAMES.de;

let design = null;
let SUBJ = null, SUBJ_SOURCE = "";   // SUBJ = trial list 1..nLists (design.py subject number)
let PART = null;                     // participant number 1, 2, 3, ... (assignment service); lists repeat after nLists
let TOKEN = "";                      // assignment session, confirmed after the full file is saved
let PERSON = { age: "", gender: "", handedness: "" };

async function assignSubject() {
  if (DEMO) { SUBJ = 1 + Math.floor(Math.random() * CONF.nLists); SUBJ_SOURCE = "demo"; return; }
  const s = parseInt(P.get("subj") || "", 10);
  if (s > 0) { SUBJ = (s - 1) % CONF.nLists + 1; PART = s; SUBJ_SOURCE = "url"; return; }
  // Refill of a list left incomplete (check_lists.py prints these links): no assignment call.
  const L = parseInt(P.get("list") || "", 10), p = parseInt(P.get("p") || "", 10);
  if (L >= 1 && L <= CONF.nLists) { SUBJ = L; PART = p > 0 ? p : 1000 + L; SUBJ_SOURCE = "refill"; return; }
  if (DRAW_NUMBER && ASSIGN_URL) {
    // Gap-free assignment: lowest participant number not completed and not held by a session that
    // started within the last 2 h (a dropout's number goes to the next person after that).
    for (let attempt = 1; attempt <= 3 && !PART; attempt++) {
      try {
        const r = await fetch(`${ASSIGN_URL}?action=start&exp=${CONF.experiment}&sona=${encodeURIComponent(SONA_ID)}`);
        const j = await r.json();
        if (j.participant > 0 && j.list >= 1 && j.list <= CONF.nLists) {
          PART = j.participant; SUBJ = j.list; TOKEN = j.token; SUBJ_SOURCE = "assign"; return;
        }
        SUBJ_SOURCE = "random (assignment error: " + (j.error || r.status) + ")";
      } catch (e) { SUBJ_SOURCE = "random (assignment unreachable)"; }
      await new Promise((res) => setTimeout(res, 1500 * attempt));
    }
  } else if (DRAW_NUMBER) {
    try {
      const r = await fetch("https://pipe.jspsych.org/api/condition/", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ experimentID: CONF.datapipeId }) });
      const j = await r.json();
      if (r.ok && typeof j.condition === "number") {
        PART = j.condition + 1; SUBJ = (j.condition % CONF.nLists) + 1; SUBJ_SOURCE = "datapipe"; return;
      }
      SUBJ_SOURCE = "random (datapipe error: " + (j.error || r.status) + ")";
    } catch (e) { SUBJ_SOURCE = "random (datapipe unreachable)"; }
  } else SUBJ_SOURCE = UPLOAD ? "random (test run)" : "random (no upload)";
  SUBJ = 1 + Math.floor(Math.random() * CONF.nLists);
}

const pad = (n) => String(n).padStart(3, "0");
const stamp = () => {
  const d = new Date(), z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
};
const START_STAMP = stamp();
const fileBase = () => `${IS_TEST ? "TEST_" : ""}${STUDY}_P${PART ? pad(PART) : "xxx"}_L${pad(SUBJ)}${FROM_SONA ? "_" + SONA_ID : ""}_${START_STAMP}`;

// ------------------------------------------------------------------ saving (DataPipe)
async function uploadToDataPipe(text, name) {
  let lastError = "";
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const r = await fetch("https://pipe.jspsych.org/api/data/", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ experimentID: CONF.datapipeId, filename: name, data: text }) });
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

// Only complete data sets are kept: no part files at breaks, so a dropout leaves no file.
const SAVE_PARTS = false;

let warnOnLeave = true;
window.addEventListener("beforeunload", (e) => { if (warnOnLeave && !IS_TEST && !DEMO) { e.preventDefault(); e.returnValue = ""; } });

class SavePlugin {
  constructor(jsPsych) { this.jsPsych = jsPsych; }
  async trial(el) {
    if (DEMO) {                                  // nothing is saved in the demo
      warnOnLeave = false;
      window.__done = { demo: true };
      el.innerHTML = `<div class="msg">${TXT.demoEnd}</div>`;
      await new Promise(() => {});
    }
    el.innerHTML = `<div class="msg">${TXT.saving}</div>`;
    const text = this.jsPsych.data.get().json();
    const name = `${fileBase()}_full.json`;
    const res = UPLOAD ? await uploadToDataPipe(text, name) : { ok: false, error: AUTO ? "test run, not uploaded" : "no DataPipe id" };
    let confirmed = false;
    if (res.ok && TOKEN) {                       // the number counts as used only once the data are saved
      for (let attempt = 1; attempt <= 3 && !confirmed; attempt++) {
        try { const r = await fetch(`${ASSIGN_URL}?action=done&exp=${CONF.experiment}&token=${encodeURIComponent(TOKEN)}`); confirmed = !!(await r.json()).ok; }
        catch (e) { /* retry */ }
        if (!confirmed) await new Promise((r2) => setTimeout(r2, 1500 * attempt));
      }
    }
    warnOnLeave = false;
    const link = `<a class="jspsych-btn" id="dl" download="${name}" href="${URL.createObjectURL(new Blob([text], { type: "application/json" }))}">${TXT.download}</a>`;
    const credit = FROM_SONA && CONF.sonaCompletionUrl ? CONF.sonaCompletionUrl + encodeURIComponent(SONA_ID) : null;
    const creditHtml = credit ? `<p>${TXT.then}</p><p><a class="jspsych-btn" id="sona" href="${credit}">${TXT.toSona}</a></p>` : `<p>${TXT.closeWindow}</p>`;
    el.innerHTML = `<div class="msg">` + (res.ok
      ? `${TXT.savedOk}<p>${link}</p>${creditHtml}`
      : `${TXT.savedFail(res.error, CONTACT || TXT.experimenter)}<p>${link}</p>${creditHtml}`) + `</div>`;
    window.__done = { ok: res.ok, error: res.error || "", name: name, json: text, confirmed: confirmed, credit: credit };   // for automated tests
    await new Promise(() => {});                 // the end page stays
  }
}
SavePlugin.info = { name: "save-data", version: "2.0.0", parameters: {}, data: {} };

const jsPsych = initJsPsych({});

// ------------------------------------------------------------------ timeline helpers
function message(html, extra = {}) {
  return Object.assign({ type: jsPsychHtmlKeyboardResponse, stimulus: `<div class="msg">${html}</div>`, choices: [" "],
    trial_duration: AUTO ? 50 : null }, extra);
}
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function fullscreenTrial(html) {
  return { type: jsPsychFullscreen, fullscreen_mode: true, message: `<div class="msg">${html}</div>`, button_label: TXT.next };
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
      experiment: CONF.experiment, subj: SUBJ, participant: PART, source: "online", lang: LANG, key_mapping: design.KeyMapping,
      task: T.Task, block: T.Block, phase: T.Phase, trial_in_block: T.TrialInBlock, trial_index_design: T.TrialIndex,
      context: T.Context, context_id: T.ContextID, learn_tto: T.LearnTTO, moved: T.Moved,
      syms: T.Syms.join(""), letters: T.Letters, places: T.Places.join(" "), target_tto: T.TargetTTO,
      target_place: T.TargetPlace, digit: T.Digit,
    },
    on_finish: (d) => {
      Object.assign(d, PERSON);
      d.date = new Date().toISOString().replace("T", " ").slice(0, 19);
    },
  };
  return { timeline: [fullscreenGuard(), t] };
}

function breakStats(done) {          // feedback for the main trials since the previous break
  const every = design.BreakEvery;
  const L = jsPsych.data.get().filter({ trial_type: "seq-trial", task: "main" }).values()
    .filter((t) => t.block > (done - 1) * every && t.block <= done * every);
  if (!L.length) return "";
  const ok = L.filter((t) => t.correct === 1);
  const acc = Math.round(100 * ok.length / L.length);
  const rt = ok.length ? Math.round(ok.reduce((a, t) => a + t.rt, 0) / ok.length) : 0;
  return TXT.breakStats(acc, rt) + (acc < ACC_WARNING ? TXT.breakWarn : "");
}
// Break limits (build 8, 2026-12-17, as Study 5 build 17/18): every break ends automatically.
// Breaks after blocks 20, 40, 60, 80, 100 last at most 3 min, all others at most 1 min. Space ends a
// break early, as before only after minBreak. Saved per break row: break_after_part, break_long,
// break_max_s; on the Space row also break_timeout (1 = ended by the limit).
const BREAK_MAX_S = 60, LONG_BREAK_MAX_S = 180, LONG_BREAK_EVERY_BLOCKS = 20, BREAK_SOON_S = 10;
let breakEnd = 0, breakTimer = null;
function breakTick() {
  const left = Math.max(0, Math.ceil((breakEnd - performance.now()) / 1000));
  const cd = document.getElementById("cd"), soon = document.getElementById("cdsoon");
  if (cd) {
    cd.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    cd.classList.toggle("soon", left <= BREAK_SOON_S);
  }
  if (soon) soon.style.visibility = left <= BREAK_SOON_S ? "visible" : "hidden";
}
function breakTicks(on) {
  if (breakTimer) clearInterval(breakTimer);
  breakTimer = on ? setInterval(breakTick, 200) : null;
  if (on) breakTick();
}
function breakTrials(done, total, block) {
  const long = block % LONG_BREAK_EVERY_BLOCKS === 0;
  const maxS = long ? LONG_BREAK_MAX_S : BREAK_MAX_S;
  const page = (tail) => () => `<div class="msg">${TXT.breakHead(done, total, long)}${breakStats(done)}` +
    `<p>${TXT.breakLeft}<br><span id="cd" class="countdown"></span></p>${tail}` +
    `<div id="cdsoon" style="visibility:hidden">${TXT.breakSoon}</div></div>`;
  const data = { break_after_part: done, break_long: long ? 1 : 0, break_max_s: maxS };
  return [
    message("", { stimulus: page(TXT.breakWait), choices: "NO_KEYS",
      trial_duration: AUTO ? 50 : design.Stim.minBreak * 1000, data,
      on_start: () => { breakEnd = performance.now() + (AUTO ? 100 : maxS * 1000); },
      on_load: () => breakTicks(true), on_finish: () => breakTicks(false) }),
    message("", { stimulus: page(TXT.breakGo), data,
      trial_duration: () => Math.max(0, Math.round(breakEnd - performance.now())),
      on_load: () => breakTicks(true),
      on_finish: (d) => { breakTicks(false); d.break_timeout = d.response === null ? 1 : 0; } }),
  ];
}

function consentForm() {
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `<div class="msg">${TXT.consent(CONTACT || TXT.experimenter)}</div>`,
    html: `<p><label><input type="checkbox" name="consent" value="1" required> ${TXT.consentCheck}</label></p>`,
    button_label: TXT.next,
    data: { consent: 1 },
  };
}

function infoForm() {
  const sel = (name, label, opts) => `<p><label>${label}<br><select name="${name}" required>` +
    `<option value=""></option>` + opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join("") + `</select></label></p>`;
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `<div class="msg">${TXT.info}</div>`,
    html: `<p><label>${TXT.age}<br><input name="age" type="number" min="18" max="99" required></label></p>` +
      sel("gender", TXT.gender, TXT.genderOpts) + sel("handedness", TXT.hand, TXT.handOpts),
    button_label: TXT.next,
    on_finish: (d) => {
      PERSON = { age: parseInt(d.response.age, 10), gender: d.response.gender, handedness: d.response.handedness };
      jsPsych.data.addProperties(PERSON);
    },
  };
}

function buildTimeline() {
  const km = design.KeyMapping === "A" ? ["ArrowUp", "ArrowDown"] : ["ArrowDown", "ArrowUp"];
  const k4 = KEYNAME[km[0]], k5 = KEYNAME[km[1]];
  const nB = design.NLearn + design.NReloc, every = design.BreakEvery, nParts = nB / every;
  const tl = [];
  if (AUTO || DEMO) PERSON = { age: 30, gender: "D", handedness: "R" };   // no forms; nothing is saved
  else tl.push(consentForm(), infoForm());
  if (!AUTO) tl.push(fullscreenTrial(TXT.fs));
  tl.push(message(TXT.distance));
  tl.push(message(TXT.instr(k4, k5)));
  (QUICK ? design.Practice.slice(0, 3) : design.Practice).forEach((T) => tl.push(seqTrial(T)));
  tl.push(message(TXT.practiceEnd(k4, k5, nB)));

  let blocks = [];
  for (let b = 1; b <= nB; b++) blocks.push(b);
  if (QUICK) blocks = [1, every, design.NLearn + 1, design.NLearn + every];   // includes one break
  blocks.forEach((b, i) => {
    let trials = design.Main.filter((T) => T.Block === b);
    if (QUICK) trials = trials.slice(0, 4);
    trials.forEach((T) => tl.push(seqTrial(T)));
    if (b % every === 0 && b < nB && i < blocks.length - 1) tl.push(...breakTrials(b / every, nParts, b));
  });
  tl.push(message(TXT.recog));
  (QUICK ? design.Recog.slice(0, 3) : design.Recog).forEach((T) => tl.push(seqTrial(T)));
  tl.push({ timeline: [{ type: jsPsychFullscreen, fullscreen_mode: false, delay_after: 0 }], conditional_function: isFullscreen });
  tl.push({ type: SavePlugin });
  return tl;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.shiftKey) {
    if (!DEMO) jsPsych.data.get().localSave("json", `${fileBase()}_aborted.json`);
    jsPsych.abortExperiment(DEMO ? "Demo stopped." : "Aborted (Shift+Esc), data saved.");
  }
});

// isPhoneOrTablet() is in device-check.js (also used by device.html).

// First page: language (own layer, before jsPsych starts)
function chooseLanguage() {
  if (LANG) return Promise.resolve();
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;text-align:center;background:#000";
    el.innerHTML = `<div class="msg"><p>Bitte wählen Sie die Sprache.<br>Please choose your language.</p>` +
      `<p><button class="jspsych-btn" data-l="de">Deutsch</button> &nbsp; ` +
      `<button class="jspsych-btn" data-l="en">English</button></p></div>`;
    document.body.appendChild(el);
    el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { LANG = b.dataset.l; el.remove(); resolve(); }));
  });
}

(async () => {
  if (isPhoneOrTablet()) {
    document.body.innerHTML = `<div class="msg" style="margin:40px auto">${TXTS.de.mobile}<hr>${TXTS.en.mobile}</div>`;
    return;
  }
  if (AUTO && !LANG) LANG = "de";
  await chooseLanguage();
  TXT = TXTS[LANG]; KEYNAME = KEYNAMES[LANG];
  await assignSubject();
  const r = await fetch(`trials/S${pad(SUBJ)}.json?v=${window.STUDY_BUILD || ""}`);
  if (!r.ok) {
    document.body.innerHTML = `<p style="color:#ddd">No trial list for participant ${SUBJ} (trials/S${pad(SUBJ)}.json).</p>`;
    return;
  }
  design = await r.json();
  if (design.Experiment !== CONF.experiment) {
    document.body.innerHTML = `<p style="color:#ddd">Trial list / experiment mismatch.</p>`;
    return;
  }
  jsPsych.data.addProperties({ study: STUDY, experiment: CONF.experiment, subj: SUBJ, participant: PART, subj_source: SUBJ_SOURCE,
    sona_id: FROM_SONA ? SONA_ID : "", test_run: IS_TEST ? 1 : 0, demo: DEMO ? 1 : 0, lang: LANG, build: window.STUDY_BUILD || "",
    screen_w: screen.width, screen_h: screen.height, dpr: window.devicePixelRatio, user_agent: navigator.userAgent, start: START_STAMP });
  window.__state = { subj: SUBJ, part: PART, source: SUBJ_SOURCE, token: TOKEN };
  jsPsych.run(buildTimeline());
})();
