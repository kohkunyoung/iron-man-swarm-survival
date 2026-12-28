---
name: swarm-collab
description: >-
  Synchronizes Git state, reads and updates HANDOFF.md, and validates DOM IDs,
  script load order, data schema integrity, and headless gameplay boot across
  Antigravity and Codex (GPT) collaborations on IRON MAN: SWARM SURVIVAL. Use
  whenever starting or finishing edits, reviewing remote GPT/Codex commits, or
  sharing game previews in this repository.
---

# Swarm Survival — Antigravity ↔ Codex(GPT) Collaboration Skill

Follow this workflow so Antigravity and Codex(GPT) never overwrite or break each other's changes.

## 1. Pre-Task Sync (Before Edits, Reviews, or Preview Links)

1. Fetch and check remote commits:
   ```bash
   git fetch origin main && git status -sb && git log -3 --stat origin/main
   ```
2. If the working tree is clean and `origin/main` is ahead, fast-forward immediately (`git pull --ff-only origin main`). If local edits exist, preserve them and integrate safely.
3. Read [HANDOFF.md](../../../HANDOFF.md) to see the latest agent changes, newly added DOM IDs, and architectural notes.

## 2. Pre-Commit Contract Verification

Before committing any HTML, CSS, JavaScript, or data change, run the zero-dependency verification script:

```bash
node .agents/skills/swarm-collab/scripts/verify.js
```

It checks:
- Syntax validity of `js/data.js`, `js/audio.js`, `js/renderer.js`, and `js/game.js`.
- Zero-build / `file://` compatibility (sequential script order, no `type="module"`, no external CDN assets).
- 1:1 DOM ID contract between `index.html` and `cacheDomElements()` in `js/game.js` (zero missing or duplicate IDs).
- `IronGame.Data` cross-references (suits, weapons, evolutions, modules, waves, events, multi-layer bosses, and `ironman_swarm_save_v1` save key).
- Headless boot, lobby render, and 15-frame combat simulation across every character in `Data.SUITS`.

## 3. Handoff & Push

1. Update [HANDOFF.md](../../../HANDOFF.md) (and `GDD.md` / `TODO.md` when gameplay numbers or checklists change).
2. Commit only task-related files with a Korean commit title prefixed with `[Antigravity]` or `[Codex]` and a Korean body listing **변경 이유**, **검증 결과**, and **남은 확인 사항**.
3. Push directly to `origin main` (never force-push) and share the commit link with the user.
