// LK.Online: WebSocket client for the kart server (D:\lolohub\kart-server, port 8100). Browser only.
//
// The server runs ONE shared room and the whole simulation; clients send inputs and draw snapshots.
// Room phases: 'lobby' (nobody racing, anyone can pick a track) -> 'starting' (10 s countdown, pick a character)
//   -> 'racing' (hot join: take any kart no human drives) -> 'results' (12 s) -> 'lobby'.
//
// API
//   LK.Online.available          true when this page can go online (served by the kart server, or ?server=host:port)
//   LK.Online.connect(name)      -> Promise (resolves once welcomed). Auto-reconnects are not done: call again.
//   LK.Online.on(type, fn)       events:
//      'room'    (room)          room = { phase, trackId, startsIn, laps, raceId,
//                                         players: [{ id, name, driverId|null }],      // everyone connected
//                                         karts: [{ driverId, playerId|null, name|null }] } // racing: who drives what
//      'start'   ({ setup, raceId, snapshot|null, driverId })   a race you are in begins (or you hot-joined one)
//      'snap'    ({ snapshot, events })                         ~20 per second while racing
//      'results' ({ results })                                  race over (results as LK.Race.results())
//      'close'   ()                                             connection lost
//   LK.Online.chooseTrack(trackId)   lobby: starts the 10 s countdown for everyone
//   LK.Online.pick(driverId)         starting: claim a free character; racing: hot join as that character's kart
//   LK.Online.sendInput(input)       racing: { throttle, brake, steer, item }
//   LK.Online.leave()                give your kart back to the AI and go back to the lobby view
//   LK.Online.respawn()              racing: ask the server to put my kart back on the road
//   LK.Online.me / .room / .connected / .myDriver()   current state
//   LK.Online.ping                   last round-trip time in ms
'use strict';
(function (LK) {
  const qs = new URLSearchParams(location.search);
  // Served by the home server (port 8080, also from the internet) or the kart server itself (8100): both answer
  // /_kart/ws. Not on GitHub Pages / file:// (no server there).
  const hosted = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname);
  const target = qs.get('server') || (hosted ? location.host : null);
  const listeners = {};
  let ws = null, lastInput = '', inputT = 0;

  const O = {
    available: !!target && 'WebSocket' in window,
    connected: false,
    me: null,
    room: null,
    ping: 0,
    on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); return () => { listeners[type] = listeners[type].filter((f) => f !== fn); }; },
    emit(type, data) { for (const fn of listeners[type] || []) { try { fn(data); } catch (e) { console.error(e); } } },
    connect(name) {
      if (!O.available) return Promise.reject(new Error('offline'));
      if (ws && O.connected) { send({ t: 'hello', name }); return Promise.resolve(O.me); }
      return new Promise((resolve, reject) => {
        const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
        ws = new WebSocket(proto + target + '/_kart/ws');
        let welcomed = false;
        ws.onopen = () => send({ t: 'hello', name: name || 'PLAYER' });
        ws.onmessage = (e) => {
          let m; try { m = JSON.parse(e.data); } catch (err) { return; }
          if (m.t === 'welcome') { O.me = m.id; O.connected = true; welcomed = true; resolve(m.id); }
          else if (m.t === 'room') { O.room = m.room; O.emit('room', m.room); }
          else if (m.t === 'start') O.emit('start', m);
          else if (m.t === 'snap') O.emit('snap', m);
          else if (m.t === 'results') O.emit('results', m);
          else if (m.t === 'pong') O.ping = Math.round(performance.now() - m.c);
          else if (m.t === 'error') console.warn('[kart server]', m.msg);
        };
        ws.onclose = () => { O.connected = false; ws = null; if (!welcomed) reject(new Error('closed')); O.emit('close'); };
        ws.onerror = () => {};
      });
    },
    myDriver() {
      const r = O.room;
      if (!r) return null;
      const p = r.players.find((x) => x.id === O.me);
      return p ? p.driverId : null;
    },
    chooseTrack(trackId) { send({ t: 'track', trackId }); },
    pick(driverId) { send({ t: 'pick', driverId }); },
    leave() { send({ t: 'leave' }); },
    respawn() { send({ t: 'respawn' }); },  // racing: put my kart back on the road (R key)
    // sends at most 30/s, and at once when the input changes
    sendInput(i) {
      const s = JSON.stringify([+(i.throttle || 0).toFixed(2), +(i.brake || 0).toFixed(2), +(i.steer || 0).toFixed(2), i.item ? 1 : 0]);
      const now = performance.now();
      if (s === lastInput && now - inputT < 100) return;
      if (s !== lastInput || now - inputT >= 33) { send({ t: 'input', i: s }); lastInput = s; inputT = now; }
    },
  };
  function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  setInterval(() => send({ t: 'ping', c: performance.now() }), 2000);
  LK.Online = O;
})(window.LK);
