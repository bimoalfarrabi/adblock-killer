import { beforeEach, describe, expect, it } from "vitest";
import { restorePageState } from "../../src/core/style-restore";

describe("restorePageState", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.documentElement.removeAttribute("style");
    document.body.removeAttribute("style");
    document.documentElement.className = "";
    document.body.className = "";
  });

  it("resets scroll lock and blur on body", () => {
    document.body.style.overflow = "hidden";
    document.body.style.filter = "blur(4px)";
    document.body.classList.add("modal-open");

    restorePageState();

    expect(document.body.style.overflow).toBe("");
    expect(document.body.style.filter).toBe("");
    expect(document.body.classList.contains("modal-open")).toBe(false);
  });

  it("clears wall classes from html and body but keeps unrelated classes", () => {
    document.documentElement.classList.add("no-scroll", "theme-dark");
    document.body.classList.add("adblock-detected", "locked", "user-page");

    restorePageState();

    expect(document.documentElement.classList.contains("no-scroll")).toBe(false);
    expect(document.documentElement.classList.contains("theme-dark")).toBe(true);
    expect(document.body.classList.contains("adblock-detected")).toBe(false);
    expect(document.body.classList.contains("locked")).toBe(false);
    expect(document.body.classList.contains("user-page")).toBe(true);
  });

  it("resets every wall-related inline property without nuking the style attribute", () => {
    document.body.style.overflowY = "hidden";
    document.body.style.position = "fixed";
    document.body.style.backdropFilter = "blur(2px)";
    document.body.style.pointerEvents = "none";
    document.body.style.userSelect = "none";
    document.body.style.height = "100vh";
    document.body.style.paddingRight = "17px";
    document.body.style.color = "red";

    restorePageState();

    expect(document.body.style.overflowY).toBe("");
    expect(document.body.style.position).toBe("");
    expect(document.body.style.backdropFilter).toBe("");
    expect(document.body.style.pointerEvents).toBe("");
    expect(document.body.style.userSelect).toBe("");
    expect(document.body.style.height).toBe("");
    expect(document.body.style.paddingRight).toBe("");
    expect(document.body.style.color).toBe("red");
    expect(document.body.hasAttribute("style")).toBe(true);
  });

  it("is idempotent", () => {
    document.body.style.overflow = "hidden";
    document.documentElement.style.filter = "blur(4px)";

    restorePageState();
    expect(() => restorePageState()).not.toThrow();
    expect(document.body.style.overflow).toBe("");
    expect(document.documentElement.style.filter).toBe("");
  });
});
