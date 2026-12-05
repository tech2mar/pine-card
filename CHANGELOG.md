# Changelog

All notable changes to Pine Card. Newest first.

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
