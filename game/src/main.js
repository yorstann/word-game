// main.js — SYLLINK's browser entry: one job, start the app.
// Reads ?shot=start|play|end&seed=N for deterministic demo states
// (the screenshots), otherwise starts a fresh random game.
import { startApp } from "./ui.js";

startApp();
