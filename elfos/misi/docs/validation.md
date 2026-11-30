# ElfOS validation

Run the checks from `elfos/`:

```sh
npm install
npm run lint
npm run typecheck
npm test
npm run build
```

The focused tests cover deterministic seeded arrivals, inactive-city freezing, incident release, portal transfer, fireplace completion, fictional latch hold ordering, and gate cleaning/alignment ordering.

Manual smoke path:

1. Start `npm run dev` and open the displayed local URL.
2. Watch Northstar arrival signals, choose **Assist**, and finish a response module.
3. Open a portal house and send an available runner through it; the map should switch for a cross-city route.
4. Toggle pause and reduced motion in Settings.
5. Open the semantic map list at a narrow viewport and use its buttons.

The prototype is session-only. It does not contain deployment, publishing, user authentication, or submission automation.
