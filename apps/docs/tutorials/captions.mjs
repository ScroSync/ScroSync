// Prints WebVTT captions made from the step lines of one page: node captions.mjs mark-watched.html
import { readFileSync } from 'node:fs';

const html = readFileSync(process.argv[2], 'utf8');
const total = Number(html.match(/data-composition-id="[^"]+"[^>]*?data-duration="([\d.]+)"/)[1]);
const steps = [...html.matchAll(/class="step clip" data-start="([\d.]+)" data-duration="([\d.]+)">([^<]+)</g)].map(([, start, length, text]) => ({ start: +start, end: +start + +length, text }));

steps.forEach((s, i) => {
  const next = steps[i + 1]?.start ?? total;
  if (Math.abs(s.end - next) > 0.001) throw new Error(`Step ${i + 1} ends at ${s.end}, but the next one starts at ${next}.`);
});

const time = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23);
console.log('WEBVTT\n');
steps.forEach((s, i) => console.log(`${i + 1}\n${time(s.start)} --> ${time(s.end)}\n${s.text}\n`));
