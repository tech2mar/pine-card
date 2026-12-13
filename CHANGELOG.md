# Changelog

All notable changes to Pine Card. Newest first.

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
