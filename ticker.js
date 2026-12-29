// Browsers slow down timers in tabs that are not visible. A worker keeps an even beat while you play.
setInterval(() => postMessage(0), 4000);
