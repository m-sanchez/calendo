importScripts("calendo.js");
postMessage({ type: "loaded", version: calendo.version });

// The first readings compile the reader's large patterns, so they run before the visitor's.
const clock = new Date().toISOString();
for (const text of [
  "orders from 1 to 5 May 2026",
  "the invoice from 03/04/2026",
  "tickets since noon yesterday"
])
  calendo.read(text, { now: clock, timeZone: "UTC" });
postMessage({ type: "ready" });

onmessage = ({ data }) => {
  try {
    const reading = calendo.read(data.text, {
      now: data.now,
      timeZone: data.timeZone
    });
    postMessage({ id: data.id, reading });
  } catch (error) {
    postMessage({ id: data.id, error: error.message });
  }
};
