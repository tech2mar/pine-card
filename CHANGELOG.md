# Changelog

All notable changes to Pine Card. Newest first.

## 0.4.4 – a foreign login no longer breaks the card

- Fixed a race from 0.4.3: when someone else logs in to the tree (a second Home Assistant, the Twinkly app, a test script) while the card reads it in parallel, the card could show a JSON error and no current state. A request now only discards the token it actually used, a 401 is answered with a clear message instead of being read as JSON, and a request is retried up to three times; the login itself starts once more if it is interrupted between login and verify.
- The fake tree now answers 401 with plain text like a real one and can delay answers randomly (`jitter`), so the race is reproducible in tests: 7 parallel reads with a foreign login, 10 rounds.

**Why:** found on the test Home Assistant with a real tree on 20 December 2026.

## 0.4.3 – less work per frame and per card load

- The card no longer recalculates the LED positions and their depth order on every frame. Measured in the browser harness with 400 LEDs: about 0.29 ms instead of 0.37 ms per frame, roughly a fifth less work; the remaining time is colour calculation.
- Loading the card asks the tree for its LED layout and firmware only once instead of on every refresh (the layout is cached for five minutes), and the remaining reads run in parallel.
- Parallel requests share one login to the tree instead of each replacing the other's token.
- A device that answers without JSON, and a movie whose id the tree does not report, give a clear error instead of a traceback.
- RGBW devices are refused during setup with a message in English and German.

**Why:** a third audit on 19/20 December 2026 looked at performance and at the gaps left after 0.4.2.

## 0.4.2 – saving looks works again, safer uploads

- Saving a look from the card works again. Since 0.3.0 the integration rejected every save with "wrong number of LEDs".
- A saved look can be sent to a tree that stores only one animation every time, not just the first time.
- A new version of a look is checked before the old movie is removed: if it does not fit, the old look stays on the tree and can still be played. A failed upload leaves no empty movie behind.
- Trees with more or fewer than 55 movie slots are handled with their own limit.
- Removing a tree in Home Assistant deletes its looks and frees its movies on the tree.
- The `pine_card.play_look` service reports a clear error in the automation instead of an error trace, and the tree can be picked from a list.
- The card shows the tree again without a page reload once a tree has been set up, and no longer reports errors in the browser log when it is attached again.
- The integration waits at most 10 seconds for a tree that does not answer (uploads: 60 seconds).
- Addresses of the IPv6 form work.
- Malformed look data is rejected with a clear message instead of an error in the log; the integration assigns look ids itself.
- Small fixes: film ids and "Undo" are shown correctly in both languages.

**Why:** a code audit on 19 December 2026 found that a hardening change had broken the save function, and a few weaker places in rarely used paths.

## 0.4.1 – brighter twinkle, effects for the whole tree

- Twinkle keeps the tree lit (45 % instead of 18 % between sparkles); with Spin the tree no longer goes almost black.
- Tapping an effect applies it to the whole tree; colours stay. One undo step.
- Slider labels stay readable when the handle sits on them.

**Why:** seen on a phone recording: the twinkling tree looked dark, picking an effect seemed to do nothing, and “Brush” read “Erush”.

## 0.4.0 – simpler editor, lighter on phones

- The card only draws when something changes. A calm look is drawn once and then costs nothing; a moving look is drawn at most 12 times a second (the speed of the movie on the tree), not 60. Off screen (scrolled away, other dashboard view) it does not draw at all.
- The editor is simpler: the Select tool, its buttons and “through the tree” are gone (Paint, Band and Fill do the same). One speed slider for the whole look instead of two. Movement (up, down, spin …) sits right under the effects instead of under “More”. Memory moved into “Looks”. Two collapsible sections instead of four.

**Why:** the card kept a phone busy all the time, even for a look that does not move, and the editor had more controls than needed.

## 0.3.2 – preview in the dashboard, editor full screen

**Why this update:** Even with the 0.3.1 fix, the tree area still took every one-finger
touch. With the card in the middle of a dashboard you could not scroll past it to the
cards above or below – scrolling with two fingers is not something anyone finds by
themselves.

**What changed**

- The card now shows a **small preview** of the tree by default. One finger scrolls the
  page as usual, the tree takes no touch at all.
- Saved looks appear as buttons under the preview and play with one tap.
- **Tap the tree** (or the pencil) to open the editor **full screen**. There, painting
  and rotating work as before. ✕, Esc or the back gesture closes it.
- New option `inline: true` (visual editor: "Edit inside the dashboard") keeps the old
  behaviour, with everything inside the card.
- The card **opens with what is on the tree**: a saved look that is playing is loaded, and
  the line under the title says what the tree shows (a look, a colour, a playlist, an
  effect from the Twinkly app, or off). Otherwise the look last sent – from any device –
  is loaded, so the card keeps your last design.
- The tree is drawn with the **proportions of a real tree** (taller than wide) instead of
  stretching to the card's width; the preview and the full-screen editor are taller.
- Fix: the tree could stay dark when Home Assistant attached the card before its data had
  arrived.

## 0.3.1 – touch fix for phones

**Why this update:** On a phone the card could fill the whole screen. Because the tree
area catches every touch (so painting never moves the page), there was no free spot left
to scroll – the dashboard was stuck and you could not reach the cards below.

**What changed**

- **Two fingers up/down scroll the page**, even when the card fills the screen.
  Two fingers sideways still rotate the tree. The direction is decided once per gesture
  (after about 10 px), so scrolling never turns into rotating halfway through.
- **Sliders and the colour row let the page scroll** when you swipe across them
  vertically; tapping and dragging them works as before.
- **The tree area is smaller on phones:** at most 45 % of the screen height
  (was 52 %), so part of the page above or below is always visible.
- **Fix:** starting a two-finger gesture in *Select* mode no longer selects an LED
  by accident.

One finger on the tree still works like a trackpad: it paints or selects and nothing
else moves.

**Update:** HACS → Pine Card → Update, then reload the browser (or clear the app cache
on the phone) so the new card file is loaded.

## 0.3.0

- Device search: finds trees on the local network, one entry per device; follows
  DHCP address changes for known devices (checks the MAC address first).
- Presets: 6 pictures and 6 colour schemes.
- Emoji as pictures (any emoji, 24 favourites).
- Moving pictures on walls (slide / rise).
- Optional: hide the card while the tree is offline (`hide_when_offline`,
  `offline_entity`), with a visual editor.
- Hardening: checks for looks, uploads and host names; escaped text in the card.

## 0.2.0

- Painting is the default mode; Band tool (2–12 segments) and fill bucket.
- Memory view: shows free space on the device, the largest movies, and deletes only
  movies made by Pine Card; checks space before uploading.
- Shapes: tree, wall/curtain, line.
- User guide (English and German).

## 0.1.6

- First public version.
