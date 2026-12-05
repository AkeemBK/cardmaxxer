import assert from "node:assert/strict";
import { test } from "node:test";
import { brandMatches, hostOk } from "./merchant-icon-match.mjs";

test("website host must stay on the same brand", () => {
  assert.equal(hostOk("tesco.com", "www.tesco.com"), true);
  assert.equal(hostOk("hm.com", "www2.hm.com"), true);
  assert.equal(hostOk("music.amazon.co.uk", "amazon.co.uk"), true);
  assert.equal(hostOk("topshop.com", "www.asos.com"), false);
  assert.equal(hostOk("shellenergy.co.uk", "octopus.energy"), false);
  assert.equal(hostOk("tesco.com", "eviltesco.com"), false);
});

test("sister brands do not share a match", () => {
  assert.equal(brandMatches("Tesco", "tesco.com", "Tesco"), true);
  assert.equal(brandMatches("Tesco Mobile", "tescomobile.com", "Tesco Mobile"), true);
  assert.equal(brandMatches("Tesco Mobile", "tesco.com", "Tesco"), false);
  assert.equal(brandMatches("Virgin Media", "virginmedia.com", "Virgin Media"), true);
  assert.equal(brandMatches("Virgin Media", "virginatlantic.com", "Virgin Atlantic"), false);
  assert.equal(brandMatches("Virgin Atlantic", "virginatlantic.com", "Virgin Atlantic"), true);
  assert.equal(brandMatches("Virgin Atlantic", "virginmedia.com", "Virgin Media"), false);
  assert.equal(brandMatches("Uber Eats", "ubereats.com", "Uber Eats"), true);
  assert.equal(brandMatches("Uber Eats", "uber.com", "Uber"), false);
  assert.equal(brandMatches("National Trust", "nationaltrust.org.uk", "National Trust"), true);
  assert.equal(brandMatches("National Trust", "nationalexpress.com", "National Express"), false);
  assert.equal(brandMatches("Shell Energy", "shellenergy.co.uk", "Shell Energy"), true);
  assert.equal(brandMatches("Shell Energy", "shell.co.uk", "Shell"), false);
  assert.equal(brandMatches("BP Pulse", "bppulse.co.uk", "BP Pulse"), true);
  assert.equal(brandMatches("BP Pulse", "bp.com", "BP"), false);
  assert.equal(brandMatches("Sky Bet", "skybet.com", "Sky Bet"), true);
  assert.equal(brandMatches("Sky Bet", "sky.com", "Sky"), false);
});

test("a short name must be in the website address", () => {
  assert.equal(brandMatches("Very", "very.co.uk", "Very"), true);
  assert.equal(brandMatches("Very", "argos.co.uk", "A very large store"), false);
  assert.equal(brandMatches("B&Q", "diy.com", "DIY.com"), false);
  assert.equal(brandMatches("B&Q", "diy.com", "B&Q DIY", ["b&q"]), true);
  assert.equal(brandMatches("H&M", "hm.com", "H&M", ["hm"]), true);
  assert.equal(brandMatches("Co-op Food", "coop.co.uk", "Co-op", ["coop"]), true);
});

test("a title can confirm a short website address", () => {
  assert.equal(brandMatches("American Airlines", "aa.com", "American Airlines"), true);
  assert.equal(brandMatches("American Airlines", "theaa.com", "The AA"), false);
  assert.equal(brandMatches("The AA", "theaa.com", "The AA"), true);
});

test("a plus in the name still matches the website", () => {
  assert.equal(brandMatches("Disney+", "disneyplus.com", "Disney+"), true);
  assert.equal(brandMatches("Everyman Cinemas", "everymancinema.com", "Everyman Cinema"), true);
  assert.equal(brandMatches("Build-A-Bear Workshop", "buildabear.co.uk", "Build-A-Bear"), true);
});

test("parent brands keep their own product names", () => {
  assert.equal(brandMatches("Amazon Prime Video", "primevideo.com", "Prime Video"), true);
  assert.equal(brandMatches("Amazon Fresh", "amazon.co.uk", "Amazon", ["amazon"]), true);
  assert.equal(brandMatches("Google Play", "play.google.com", "Google Play"), true);
  assert.equal(brandMatches("Apple Music", "music.apple.com", "Apple Music"), true);
  assert.equal(brandMatches("Apple Music", "apple.com", "Apple"), false);
});
