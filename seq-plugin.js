/* jsPsych 8 plugin "seq-trial": one trial of the Study 3 relocation experiments (browser version).
 *
 * Same display and timing as the PsychoPy version (START_Experiment.py) and Study 1 Exp 1:
 * black background, 5 grey squares on the upper semicircle, white fixation cross; sizes in
 * fractions of the window height (design.STIM, 'height' units; y up from the window centre).
 *   search: fixation 500 ms -> 5 items x 350 ms; the response (arrow keys, from digit onset, max
 *           2000 ms) ends the sequence; correct -> blank 1000 ms; error/no response -> "Wrong!"
 *           1000 ms + blank 1000 ms.
 *   recog:  fixation 500 ms -> 5 items x 350 ms -> question, yes/no without time limit -> 500 ms.
 * Timing: requestAnimationFrame; an item is replaced once it has been up for itemDur minus half a
 * frame. Times are on the performance.now() clock; rt = key event timeStamp - digit frame time.
 * Keys pressed before the digit appears are ignored (as in Study 1).
 */
var jsPsychSeqTrial = (function (jspsych) {
  "use strict";
  const PT = jspsych.ParameterType;
  const info = {
    name: "seq-trial",
    version: "1.0.0",
    parameters: {
      trial_info: { type: PT.OBJECT, default: undefined },   // one trial of the design JSON
      mode: { type: PT.STRING, default: "search" },          // "search" | "recog"
      stim: { type: PT.OBJECT, default: undefined },         // design.STIM
      keymap: { type: PT.OBJECT, default: { 4: "ArrowUp", 5: "ArrowDown" } },
      yes_keys: { type: PT.OBJECT, default: ["j"] },
      no_keys: { type: PT.OBJECT, default: ["n"] },
      text_wrong: { type: PT.STRING, default: "Falsch!" },
      text_question: { type: PT.STRING, default: "" },
      autopilot: { type: PT.BOOL, default: false },          // tests: simulated responses
    },
    data: {
      response: { type: PT.STRING }, correct: { type: PT.INT }, timeout: { type: PT.INT },
      rt: { type: PT.FLOAT }, item_durs: { type: PT.STRING }, frame_ms: { type: PT.FLOAT },
    },
  };

  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  class SeqTrialPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display_element, trial) {          // no promise returned: ends with finishTrial
      const S = trial.stim, T = trial.trial_info;
      const W = window.innerWidth, H = window.innerHeight, dpr = window.devicePixelRatio || 1;
      display_element.innerHTML =
        `<canvas id="seq-canvas" style="position:fixed;left:0;top:0;width:${W}px;height:${H}px;` +
        `cursor:none;background:${rgb(S.bg)}"></canvas>`;
      const canvas = display_element.querySelector("#seq-canvas");
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = Math.floor(W / 2), cy = Math.floor(H / 2);
      const px = (h) => h * H;
      const placeXY = (p) => {
        const a = S.anglesDeg[p - 1] * Math.PI / 180;
        return [cx + px(S.radius) * Math.cos(a), cy - px(S.radius) * Math.sin(a)];
      };
      const fontPx = Math.round(px(S.symbolHeight));
      const sq = px(S.placeholderSize);

      function draw(opts) {
        ctx.fillStyle = rgb(S.bg);
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = rgb(S.placeholderCol);
        for (let p = 1; p <= 5; p++) {
          const [x, y] = placeXY(p);
          ctx.fillRect(Math.round(x - sq / 2), Math.round(y - sq / 2), Math.round(sq), Math.round(sq));
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `${fontPx}px Arial, Helvetica, sans-serif`;
        if (opts.fix) { ctx.fillStyle = rgb(S.fixCol); ctx.fillText("+", cx, cy); }
        if (opts.sym) {
          const [x, y] = placeXY(opts.place);
          ctx.fillStyle = rgb(S.symbolCol);
          ctx.fillText(opts.sym, x, y);
        }
        if (opts.wrong) { ctx.fillStyle = rgb(S.wrongCol); ctx.fillText(opts.wrong, cx, cy); }
        if (opts.question) {
          ctx.fillStyle = rgb(S.textCol);
          ctx.font = `${Math.round(px(0.03))}px Arial, Helvetica, sans-serif`;
          ctx.fillText(opts.question, cx, cy + px(0.2));
        }
      }

      // Draw the empty screen (background + placeholders) now, before the first animation frame:
      // otherwise the new canvas is shown blank for one frame at every trial start (a visible
      // flicker of the placeholders every few seconds; fixed in build 9). Timing is unchanged.
      draw({});

      const frame = () => new Promise((res) => requestAnimationFrame(res));
      const deltas = [];
      let lastTs = null;
      const tick = async () => {
        const ts = await frame();
        if (lastTs !== null) deltas.push(ts - lastTs);
        lastTs = ts;
        return ts;
      };
      const frameMs = () => {
        if (deltas.length < 3) return 16.7;
        const d = deltas.slice().sort((a, b) => a - b);
        return d[Math.floor(d.length / 2)];
      };
      // Keep drawing drawOpts until durMs have elapsed since t0. Returns the timestamp of the frame
      // in which the next screen must be drawn (draw it right away, in the same frame), or null if
      // stop() ended it early.
      const holdUntil = async (t0, durMs, drawOpts, stop) => {
        for (;;) {
          if (stop && stop()) return null;
          const ts = await tick();
          if (ts - t0 >= durMs - frameMs() / 2) return ts;
          draw(drawOpts);
        }
      };

      // keyboard
      const keymap = trial.keymap;                   // digit -> key
      const respKeys = trial.mode === "search" ? [keymap[4], keymap[5]]
        : trial.yes_keys.concat(trial.no_keys);
      let digitOnset = null, lastOnset = null, resp = null;
      const onKey = (e) => {
        if (e.repeat) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (!respKeys.includes(k)) return;
        e.preventDefault();
        if (resp) return;
        if (trial.mode === "search") {
          if (digitOnset === null || e.timeStamp < digitOnset) return;
          resp = { key: k, t: e.timeStamp };
        } else if (lastOnset !== null) {
          resp = { key: k, t: e.timeStamp };
        }
      };
      document.addEventListener("keydown", onKey);

      const run = async () => {
        const tto = T.TargetTTO;
        let simT = null, simKey = null;
        if (trial.autopilot) {
          const r = Math.random(), good = keymap[T.Digit];
          simT = trial.mode === "search" ? 350 + Math.random() * 400 : 800;
          simKey = trial.mode === "search"
            ? (r < 0.02 ? null : (r < 0.95 ? good : (good === keymap[4] ? keymap[5] : keymap[4])))
            : (r < 0.5 ? trial.yes_keys[0] : trial.no_keys[0]);
        }
        const simulate = (ref) => {
          if (trial.autopilot && !resp && simKey && ref !== null && performance.now() - ref >= simT)
            resp = { key: simKey, t: ref + simT };
        };

        // fixation
        let ts = await tick();
        draw({ fix: true });
        ts = await holdUntil(ts, S.fixDur * 1000, { fix: true });

        // items: each one is drawn in the frame in which the previous one has had its time
        const onsets = [];
        const stopSearch = trial.mode === "search" ? () => { simulate(digitOnset); return resp !== null; } : null;
        for (let s = 1; s <= 5; s++) {
          const sym = T.Syms[s - 1] === "#" ? String(T.Digit) : T.Syms[s - 1];
          const opts = { fix: true, sym: sym, place: T.Places[s - 1] };
          draw(opts);
          onsets.push(ts);
          if (s === tto) digitOnset = ts;
          if (s === 5) lastOnset = ts;
          ts = await holdUntil(ts, S.itemDur * 1000, opts, s >= tto ? stopSearch : null);
          if (ts === null) break;                      // response: the sequence ends
        }
        if (ts !== null) onsets.push(ts);              // end of the 5th item

        let data;
        if (trial.mode === "search") {
          if (ts !== null) {                           // rest of the response window
            draw({ fix: true });
            await holdUntil(digitOnset, S.respWindow * 1000, { fix: true }, stopSearch);
          }
          document.removeEventListener("keydown", onKey);
          let pressed = null;
          if (resp && resp.t - digitOnset <= S.respWindow * 1000) pressed = resp.key === keymap[4] ? 4 : 5;
          const correct = pressed === T.Digit ? 1 : 0;
          // feedback
          ts = await tick();
          if (correct) {
            draw({});
            await holdUntil(ts, S.itiCorrect * 1000, {});
          } else {
            draw({ wrong: trial.text_wrong });
            ts = await holdUntil(ts, S.wrongDur * 1000, { wrong: trial.text_wrong });
            draw({});
            await holdUntil(ts, S.itiWrong * 1000, {});
          }
          data = {
            response: pressed === null ? "" : String(pressed), correct: correct, timeout: pressed === null ? 1 : 0,
            rt: pressed === null ? null : Math.round((resp.t - digitOnset) * 100) / 100,
          };
        } else {
          draw({ fix: true, question: trial.text_question });
          for (;;) {
            simulate(lastOnset);
            if (resp) break;
            await tick();
            draw({ fix: true, question: trial.text_question });
          }
          document.removeEventListener("keydown", onKey);
          const ans = trial.yes_keys.includes(resp.key) ? "y" : "n";
          ts = await tick();
          draw({});
          await holdUntil(ts, 500, {});
          data = {
            response: ans, correct: (ans === "y") === (T.Context === "old") ? 1 : 0, timeout: 0,
            rt: Math.round((resp.t - lastOnset) * 100) / 100,
          };
        }
        const durs = [];
        for (let i = 1; i < onsets.length; i++) durs.push(Math.round((onsets[i] - onsets[i - 1]) * 10) / 10);
        data.item_durs = durs.join(" ");
        data.frame_ms = Math.round(frameMs() * 1000) / 1000;
        data.window_w = W;
        data.window_h = H;
        data.fullscreen = (document.fullscreenElement || document.webkitFullscreenElement) ? 1 : 0;
        display_element.innerHTML = "";
        this.jsPsych.finishTrial(data);
      };
      run();
    }
  }
  SeqTrialPlugin.info = info;
  return SeqTrialPlugin;
})(jsPsychModule);
