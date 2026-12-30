# Co-op (multiplayer)

Patna Life includes an optional **2+ player co-op** mode with no dedicated server:

- **Transport:** public MQTT broker `wss://broker.emqx.io:8084/mqtt` using a small zero-dependency client
  (`src/net/mqttlite.js` + `src/net/coop.js`). Messages are JSON over topics prefixed with the room code.
- **Create / Join:** Phone → Co-op → create a room (gets a short code) or join with a friend's code.
- **Host-authoritative world state:** the host's clock and weather are broadcast so guests share the same time of
  day and weather; host position/vehicle state is shared for remote avatars/vehicles.
- **Personal wallets:** each player's economy is validated locally by the same `applyAction` rules
  (`src/core/state.js`); co-op does not transfer authority over your money.
- **Chat & gifts:** room chat and one-tap money gifts are sent as MQTT messages and applied through state actions.

**Status:** the MQTT client and co-op system are implemented and bundled (`src/net/`), and the UI flow exists, but
**two-browser co-op has not been verified end-to-end by an automated test** in this environment (the public broker
may be blocked or rate-limited on some networks). Single-player is unaffected if MQTT is unreachable (Co-op shows
offline / solo). There is **no** voice chat, no dedicated server, no anti-cheat, and no guarantee of broker uptime —
this is not a production multiplayer service.
