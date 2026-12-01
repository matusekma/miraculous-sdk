# Santa Point

A standalone ElfOS HTML presentation viewer. **An HTML file is a presentation, not a slide.** Its own JavaScript remains responsible for its internal slides, transitions, fragments and other interactive state.

## Open and present
- Choose one or more `.html` / `.htm` files with the file picker. The sidebar lists **HTML files**, distinct from the internal slide count. Add/reorder/remove operations manage files, not their internal slides.
- Open replaces the file collection only after every file reads successfully; Add appends. File order uses natural filename sorting.
- **Start presentation** requests explicit trust for an untrusted file, then enables its scripts and enters full screen. Safe preview without scripts is still available; its status reads **Enable interactive HTML**, not “slide 1 of 1.”
- **Previous slide / Next slide** and the host's arrow shortcuts operate inside the current HTML document. They never switch files. The document's own controls remain usable.
- **Exit presentation / Escape** restores the workspace. **Full screen** expands the workspace without hiding its toolbar. Native fullscreen preserves the running iframe. If fullscreen is denied, a viewport-filling modal is used; entering/leaving this fallback recreates the iframe and resets its internal state.
- Files are read as UTF-8 and held only in memory: 30 files, 10 MiB per file, 50 MiB combined. Santa Point does not upload them. Closing/reloading discards the collection.
- A 1280×720 document viewport is scaled to fit. No HTML authoring, PPTX import, or automatic access to neighboring local files. Embed local assets or use absolute HTTPS URLs in trust mode.

## Dynamic slide integration
A small bridge runs **inside** the trusted sandbox. It does not take ownership of the HTML's slide state or forcibly show/hide elements.

Detection, in order:
1. Optional `window.SantaPointPresentation` adapter (below).
2. Globally exposed `window.Reveal`: use `getSlides()` / `getCurrentSlide()` and `next()` / `prev()`. This preserves Reveal's fragment and nested-slide behavior.
3. Conventional counters (`#slide-counter`, `#slideCounter`, `.slide-counter`, `[data-slide-counter]`) containing “2 / 10” or “2 of 10”.
4. Leaf `.slide`, `[data-slide]`, or `.slides section` elements. Determine the current one through active/current/present classes, ARIA current/visibility attributes, or a single visible slide.

Updates follow internal clicks, keyboard input, and a 400 ms check for asynchronous initialization and runtime-created slides. Unsupported counts show **HTML-controlled**; detected counts without a reliable active index are explicitly marked as HTML-controlled too.

Navigation uses the custom/Reveal API where available, otherwise conventional next/previous buttons or bubbling ArrowRight/ArrowLeft keyboard events inside the iframe. This cannot integrate every custom framework: decks that reject synthetic keys or use nonstandard controls should use their own controls or expose an adapter. Toolbar controls are not disabled at the apparent final slide because a deck may still have fragments or looping navigation.

### Optional custom adapter
Expose this from the presentation's own JavaScript; use a zero-based index:

```js
window.SantaPointPresentation = {
  getState: () => ({ index: currentSlide, count: slides.length }),
  next: () => showSlide(currentSlide + 1),
  previous: () => showSlide(currentSlide - 1),
}
```

The actual implementations remain the document's responsibility. No imported code is executed in ElfOS's origin.

## Security boundary
- File contents only go into `iframe.srcDoc`, never into the host DOM.
- Safe preview: empty sandbox permissions and a restrictive CSP before user markup. Scripts/external resources/forms/plugins/nested frames/workers are blocked. Thumbnails always remain safe previews.
- Per-file trust enables scripts and HTTPS resources. Never add `allow-same-origin`, top navigation, popups, downloads, or child fullscreen permission. Trusted HTML can contact external sites and consume CPU; this is not a malware-safe execution environment.
- The host accepts only bounded numeric slide status (up to 10,000 slides), from the **active iframe WindowProxy**, with origin `null` and a per-document random channel. Late reports from other files/reloads are rejected. Status strings/counts carry no authority to run OS actions.
- The host sends only navigation/status requests to that iframe. The bridge verifies the parent source and channel. `targetOrigin: '*'` is needed for an opaque-origin iframe; source/channel checks are mandatory.
- Changing trust/reloading remounts the document. New files do not inherit trust. A custom document can misreport its own slide status, but cannot turn that into ElfOS commands.

## Verification
- Node tests cover import limits, read failures, file operations, window lifecycle, trust/CSP boundaries, unknown counts, channel/source/origin validation, bounded status payloads, bridge injection, Reveal API navigation, and generic slide/keyboard integration. The serialized bridge is executed in a VM, not tested only as source text.
- `03-dynamic-deck.html`: a single HTML document reports 3 slides. Host Next/Previous advances the internal slides. Its own Forward button updates the host count. Adding a slide at runtime updates the host to **Slide 4 of 4**. Exiting native fullscreen preserves the internal slide.
- The same three-slide flow is verified against the **production build**, ensuring bridge serialization survives bundling/minification.
- Unknown-format interactive HTML retains its own controls and is labeled HTML-controlled. Opaque-origin isolation remains intact (`iframe.contentDocument === null` from the host).
- `fullscreen-denied.html` exercises the fallback. Desktop/narrow layouts, file rejection preserving existing content, minimize/restore and viewport resizing are also covered by browser checks.
- Run `npm test`, `npm run build`, and `npm run lint`. Existing desktop lint and shared-bundle-size warnings are unrelated.

Sources: MDN `HTMLIFrameElement.srcdoc`, iframe sandbox, Fullscreen API, and the official Reveal.js API (`getSlides`, `getCurrentSlide`, `next`, `prev`). No new dependencies.
