import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import "./style.css";

gsap.registerPlugin(ScrollTrigger);

const film = document.querySelector("#film");
const heroFilm = document.querySelector("#heroFilm");
const chapterEl = document.querySelector("#chapter");
const timeEl = document.querySelector("#timecode");
const rail = document.querySelector("#rail");
const title = document.querySelector("#reelTitle");
const loader = document.querySelector("#loader");
const loaderBar = document.querySelector("#loaderBar");
const cinema = document.querySelector("#cinema");
const cinemaFilm = document.querySelector("#cinemaFilm");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const OPEN_AT = 8;
const chapters = [
  { at: 0, name: "The island" },
  { at: 0.28, name: "The approach" },
  { at: 0.55, name: "The court" },
  { at: 0.82, name: "Title" },
];

function pad(n) {
  return String(n).padStart(2, "0");
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words
    .map((word) => `<span class="word"><span>${word}</span></span>`)
    .join("");
  return el.querySelectorAll(".word span");
}

const lenis = reduced
  ? null
  : new Lenis({
      duration: 1.15,
      smoothWheel: true,
      wheelMultiplier: 0.85,
      touchMultiplier: 1.1,
    });

if (lenis) {
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

let targetTime = 0;
let cinemaOpen = false;

function seekFilm() {
  if (cinemaOpen || !film.duration || film.readyState < 1) return;
  const delta = targetTime - film.currentTime;
  if (Math.abs(delta) > 0.045) {
    film.currentTime = targetTime;
  }
}

if (!reduced) {
  gsap.ticker.add(seekFilm);
}

function timeFor(progress) {
  const duration = film.duration || 61.87;
  return OPEN_AT + progress * Math.max(0.1, duration - OPEN_AT);
}

function paintHud(progress) {
  const time = timeFor(progress);
  targetTime = time;
  timeEl.textContent = formatTime(time);
  rail.style.height = `${progress * 100}%`;
  let name = chapters[0].name;
  for (const chapter of chapters) {
    if (progress >= chapter.at) name = chapter.name;
  }
  if (chapterEl.textContent !== name) chapterEl.textContent = name;
  const titleFade = gsap.utils.clamp(0, 1, 1 - progress / 0.12);
  gsap.set(title, { autoAlpha: titleFade, y: -24 * (1 - titleFade) });
}

ScrollTrigger.create({
  trigger: ".reel",
  start: "top top",
  end: reduced ? "+=100%" : "+=480%",
  pin: true,
  anticipatePin: 1,
  scrub: reduced ? false : 0.4,
  onUpdate: (self) => {
    if (reduced) return;
    paintHud(self.progress);
  },
});

if (reduced) {
  film.muted = true;
  film.loop = true;
  film.play().catch(() => {});
}

const lineA = splitWords(document.querySelector("#lineA"));
const lineB = splitWords(document.querySelector("#lineB"));

gsap.from(lineA, {
  yPercent: 110,
  stagger: 0.04,
  ease: "power3.out",
  scrollTrigger: { trigger: "#manifesto", start: "top 75%" },
});
gsap.from(lineB, {
  yPercent: 110,
  stagger: 0.04,
  delay: 0.08,
  ease: "power3.out",
  scrollTrigger: { trigger: "#manifesto", start: "top 75%" },
});

const mm = gsap.matchMedia();
mm.add("(min-width: 861px)", () => {
  if (reduced) return;
  const track = document.querySelector("#craftTrack");
  const tween = gsap.to(track, {
    x: () => -(track.scrollWidth - window.innerWidth + 48),
    ease: "none",
    scrollTrigger: {
      trigger: ".craft",
      start: "top top",
      end: () => `+=${track.scrollWidth}`,
      pin: true,
      scrub: 1,
      invalidateOnRefresh: true,
      anticipatePin: 1,
    },
  });
  return () => tween.scrollTrigger?.kill();
});

gsap.utils.toArray(".credit-list li, .lanes li").forEach((row) => {
  gsap.from(row, {
    autoAlpha: 0,
    y: 28,
    duration: 0.7,
    ease: "power2.out",
    scrollTrigger: { trigger: row, start: "top 88%" },
  });
});

const cursor = document.querySelector(".cursor");
if (window.matchMedia("(pointer: fine)").matches && !reduced) {
  const xTo = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3.out" });
  const yTo = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3.out" });
  window.addEventListener("pointermove", (event) => {
    cursor.style.opacity = "1";
    xTo(event.clientX);
    yTo(event.clientY);
  });
}

function finishLoader() {
  const tl = gsap.timeline({
    onComplete: () => {
      loader.remove();
      ScrollTrigger.refresh();
      gsap.from(".hero-copy > *", {
        y: 28,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 0.9,
        ease: "power3.out",
      });
    },
  });
  tl.to(loaderBar, { width: "100%", duration: 0.45, ease: "power2.out" })
    .to(".loader-title", { y: -20, autoAlpha: 0, duration: 0.45, ease: "power2.in" }, "-=0.1")
    .to(loader, { yPercent: -100, duration: 0.9, ease: "power4.inOut" });
}

function boot() {
  if (heroFilm && !reduced) heroFilm.play().catch(() => {});
  if (reduced) {
    loader.remove();
    return;
  }
  gsap.from(".loader-title", {
    y: 30,
    autoAlpha: 0,
    duration: 0.8,
    ease: "power3.out",
  });
  const started = performance.now();
  const tick = () => {
    const waited = performance.now() - started;
    const ready = film.readyState >= 2;
    const buffered = film.buffered.length
      ? film.buffered.end(film.buffered.length - 1) / (film.duration || 62)
      : 0;
    const shown = Math.min(0.92, Math.max(buffered, waited / 2200));
    loaderBar.style.width = `${shown * 100}%`;
    if ((ready && waited > 700) || waited > 2800) {
      finishLoader();
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

film.addEventListener("loadeddata", () => {
  film.currentTime = OPEN_AT;
  paintHud(0);
  ScrollTrigger.refresh();
});

document.querySelector("#watch").addEventListener("click", () => {
  cinemaOpen = true;
  cinemaFilm.src = film.currentSrc || "/vale.mp4";
  const atEnd = film.duration && film.currentTime > film.duration - 1.2;
  cinemaFilm.currentTime = atEnd ? OPEN_AT : film.currentTime || OPEN_AT;
  cinema.showModal();
  lenis?.stop();
  cinemaFilm.play().catch(() => {});
});

function closeCinema() {
  cinemaFilm.pause();
  cinema.close();
  cinemaOpen = false;
  lenis?.start();
  if (film.duration) film.currentTime = targetTime;
}

document.querySelector("#cinemaClose").addEventListener("click", closeCinema);
cinema.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeCinema();
});
cinema.addEventListener("click", (event) => {
  if (event.target === cinema) closeCinema();
});

boot();
