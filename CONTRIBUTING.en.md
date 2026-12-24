---
ai_assisted: true
ai_role: "AI translated CONTRIBUTING.md from Traditional Chinese and checked links and figures against it; @HentaiP compared it with the original sentence by sentence"
human_curator: "@justatipfromthedeadsequoiatree"
human_reviewed: true
---

# 🤝 Contributing Guide

[繁體中文（Primary）](./CONTRIBUTING.md) | **English**

> **About this translation:** it follows [`CONTRIBUTING.md`](./CONTRIBUTING.md) as of commit [`b1da916b`](https://github.com/waterdolphinkiller/sao-100-floors/commit/b1da916b) (2026-12-21). If the two differ, the Chinese version applies. Many of the pages linked below are only available in Chinese.

> **Using AI to build a floor?** Check the [shared systems integration index](systems/integration/README.md) first. When you add a shared system, register when it applies, where it comes from and how to verify it.

> 💡 **Where to spend your time (and tokens):** the tower's shared systems are moving toward **one main program that mounts them all, with core contributors dividing up the development work** (see [PR #630, RFC-0011](https://github.com/waterdolphinkiller/sao-100-floors/pull/630) and [Discussion #700](https://github.com/waterdolphinkiller/sao-100-floors/discussions/700)). Once you've claimed a floor, **we suggest putting your time and AI tokens into that floor's map and environment, its town and labyrinth architecture, its materials and scene detail, and its floor boss**.
>
> For now, we don't recommend rebuilding common foundations yourself: general moves, player rigs, weapon, character and equipment stats, the common UI and HUD, or cross-floor saves. **Shared sky, weather and basic music modules already exist and are ready to use (see [Discussion #340](https://github.com/waterdolphinkiller/sao-100-floors/discussions/340))**, so there's no need to write your own weather or music engine. When your floor reaches a good stopping point, you're very welcome to help build the shared systems if you have the time and skills.

Welcome to **SAO 100 Floors**! Whether you write stories, draw maps, design boss mechanics, compose music or engineer AI prompts, or you simply love Aincrad and want to add something to one of its floors, there's a place for you here.

*English contributors are warmly welcome! You can submit PRs in English or in a bilingual format.*

**Status labels:** the [floor index](./floors/INDEX.md) uses Chinese labels. This guide uses the English names below.

| Label in the index | Name in this guide | What it means |
| :--- | :--- | :--- |
| `⬜ 待認領` | ⬜ Open | No Floor Keeper yet |
| `🤝 開放認領共創` | 🤝 Open Co-Creation | Has a pioneer draft, and a new keeper can take it over |
| `🟡 建設中` | 🟡 Draft | Has a keeper or a first skeleton |
| `🔵 審核中` | 🔵 Under Review | Specs are still being reviewed |
| `🔵 規格完備` | 🔵 Spec v1.0 | Written and data specs are complete |
| `🟣 3D 實機演進中` | 🟣 3D Beta | Has a live 3D browser world that is still being improved |
| `🟢 攻略級完工` | 🟢 Aincrad Gold | Certified as finished to the tower's highest standard |

---

## 🧭 Four Ways to Contribute

### 1. Claim a floor (become its Floor Keeper)

1. Open [`floors/INDEX.md`](./floors/INDEX.md) and find a floor marked ⬜ Open.
2. On GitHub Issues, choose **New Issue → 🏰 認領樓層（Claim a Floor）** and describe the theme you want to build.
3. Copy the templates from [`templates/`](./templates/) into a new folder for your floor, `floors/floor-XXX/`. Use [`floors/floor-001/`](./floors/floor-001/) as a reference.
4. You don't have to finish the floor in one go. Start with a **v0.1 skeleton (theme, map overview and boss concept)**, then improve it over time with other players.

**🧭 Claiming and co-creation rules** (these keep the relay moving for a worldwide community):

- **Claim limit, enforced by CI:** each Floor Keeper can hold **at most 3** exclusive floors that are still in progress (🟡 Draft, 🔵 Spec v1.0 or 🟣 3D Beta). `scripts/validate_floors.py` checks this automatically. To claim another floor, first move one of your current floors to a higher stage, or release one to the community as 🤝 Open Co-Creation. *(Translator's note: CI counts 🟡, 🔵 and 🟣 floors alike, so in practice a slot opens up only when a floor reaches 🟢 Aincrad Gold or is released.)*
- **Releasing floors that are both stalled and below the baseline** (aligned with [#465](https://github.com/waterdolphinkiller/sao-100-floors/issues/465), so that nobody can hold a floor and block it):
  - **Both of these conditions must be true:**
    1. **Stalled for 14 days.** A 🟡 Draft floor, or an early prototype clearly below the current basic quality bar, has gone **14 days in a row** without a PR that makes real progress. An unmerged PR that is still being worked on counts as progress.
    2. **Objectively behind in quality or progress.** The floor doesn't yet have an explorable world or a complete gameplay loop. As a reference point, that means being about 1.5–2 stages behind at a time when at least 75% of the tower's playable demos are in 3D, or most documented floors have reached 🔵 Spec v1.0. **Which AI model was used, and whether the floor is 2D or 3D, must never be used as criteria.** A 2D prototype is exempt if it is clearly labeled as a mechanic prototype, is data-driven (reads the floor specs directly), has tests, or has a maintainer who keeps responding.
  - **Evidence is required, and a 72-hour vote runs alongside the check-in with the keeper.** The release issue must include **a link to the last substantial update (commit or PR)** and **a hands-on playtest report of how far the floor can currently be played and where it breaks off**. Tag the current keeper to ask what they want to do, and open a **72-hour** public vote at the same time. The keeper can choose to:
    - **release the floor voluntarily**, which makes it 🤝 Open Co-Creation immediately; or
    - **commit to submitting a substantial upgrade PR within 7 days**. If they miss that deadline, the floor is released without another vote.

    **No reply within 72 hours only means that the vote gets counted. It doesn't mean the keeper has given up the floor.** A release still needs **votes from at least 3 active contributors or maintainers, with at least two-thirds in favor**. Without enough votes nothing changes, and nobody may start work on taking over the floor.
  - **Voluntary handover and credit.** A keeper who publicly announces that they're handing a floor back skips the vote, and the floor goes straight to 🤝 Open Co-Creation. Whenever a floor is released or handed over, it stops counting toward the former keeper's 3-floor limit, and they are permanently credited for the pioneer draft in `pioneer_draft` and [`MONUMENT_OF_BUILDERS.md`](./MONUMENT_OF_BUILDERS.md). Older versions with substantial original content move to `archive/`. Only empty placeholders are reset and reopened for rebuilding (see [`lore/CONFLICT_AND_EDIT_POLICY.md`](./lore/CONFLICT_AND_EDIT_POLICY.md)).
- **Five quality tiers, and no passing off documents as a finished game** (see [`AINCRAD_GOLD_STANDARD.md`](./AINCRAD_GOLD_STANDARD.md)):
  - **🔵 Spec v1.0:** the floor has its four core files (`README`, `environment.yaml`, `boss.md` and `audio.md`), at least 3 NPCs with full daily routines, a main questline that uses `world_flags`, machine-readable spatial and numeric tables, and original music. A person has also checked that it contains no filler. This is the highest tier that text and data specs can reach on their own.
  - **🟣 3D Beta:** the floor has a live WebGL 3D browser world that passes the quality rules in `scripts/validate_demos.py`. Work continues on removing clipping and improving lighting, animation and the boss fight.
  - **🟢 Aincrad Gold:** the highest certification in the tower. The floor must pass all **eight game development rules** in [`AINCRAD_GOLD_STANDARD.md`](./AINCRAD_GOLD_STANDARD.md):
    1. real physics with no clipping
    2. cinematic PBR and contact shadows
    3. working sensory and weather effects
    4. 3D spatial soundscapes and dynamic music
    5. lifelike motion blending at the level of a 46-bone rig, with an optical HUD true to the original SAO
    6. hitboxes that match real blade trails, and multi-phase boss fights without magic
    7. living towns and a complete main questline in 3D
    8. a 60 FPS performance minimum

    It also needs **an uncut recording of a full clear, and sign-off from at least 2 real people who have cleared the live build**. Ordinary PRs must not mark a floor as 🟢 Aincrad Gold themselves.
- **Improving your own floor doesn't use up a claim.** If you keep upgrading a floor of yours that's already merged, it **doesn't count as a new claim**. Examples include adding `map.yaml`, bilingual files, original music, or 3D and art assets, or polishing it from v0.2 to v1.0. Once CI passes, these PRs get priority for approval and merging.
- **🤝 Open Co-Creation floors:** these have a pioneer draft but have been released, and they include some classic canon anchor floors. A new keeper can claim one directly and take it over, develop it further or rework it. The pioneer's credit is kept permanently.
- **Respect existing claims.** If someone has already opened a claim issue for a floor, or is submitting their first PR for it, please let them land their skeleton first. You can then work together through a **Tier 2 compatible expansion**.
- **Floor 100, the Ruby Palace (final co-creation milestone, protected by CI):** this is the tower's final battle and every builder's shared destination, so it is permanently reserved as a **whole-community floor**. Nobody can claim it alone. You're welcome to submit seed proposals, and the community will complete it together once an RFC reaches consensus.

### 2. Contribute a single piece (small contributions, no barrier to entry)

You don't have to run a whole floor. You can do just the part you're best at:

- Write a side quest or hidden event for a floor.
- Design an NPC who feels like a real person, such as an eccentric weapon appraiser on Floor 37.
- Create or update creatures, monsters and bosses. Search the [creature library](https://waterdolphinkiller.github.io/sao-100-floors/creature-library/) first, then use the [draft creation guide](systems/creatures/guides/CREATURE_CREATION_GUIDE.md) to choose a model, animation or behavior. For existing work, see the [migration examples](systems/creatures/guides/MIGRATION_GUIDE.md).
- Break a sword skill down into its movements, with startup and recovery timings.
- Fill in a floor's `environment.yaml` (temperature, wind speed, smells, the feel of ground materials and soundscape).
- Write original music or an arrangement spec for a town or labyrinth.

### 3. Change the roadmap or world charter (RFC)

Think the current structure could be better?

- Copy [`rfcs/0000-template.md`](./rfcs/0000-template.md) within [`rfcs/`](./rfcs/), write up your proposal and open a PR.
- Once the community has discussed it and reached consensus, we'll write it into [`ROADMAP.md`](./ROADMAP.md) or the core specs.

### 4. Help with tools, validation and translation

- Improve [`scripts/validate_floors.py`](./scripts/validate_floors.py), or build visualization tools such as an automatic 100-floor progress chart or a map relationship diagram.
- Translate the Chinese lore and specs into English or Japanese so that more players around the world can take part.

---

## ✅ Before You Submit a Pull Request

If your PR includes creature assets, you can follow the [submission guide](systems/creatures/guides/SUBMISSION_GUIDE.md) and attach a [handoff form](systems/creatures/guides/templates/HANDOFF.md). List the existing or new IDs, where the work comes from, its rights status, what you tested and what is still missing. This grading system is on trial and doesn't replace the existing species validation.

1. **Follow the naming rules.**
   - Floor folders always use three-digit numbers: `floors/floor-001/` to `floors/floor-100/`.
   - File names use lowercase English words joined by hyphens (kebab-case), such as `boss.md`, `environment.yaml` and `quest-midnight-bell.md`.
2. **Keep content structured.**
   - Keep the YAML front matter and structured fields from the templates wherever you can, so that future programs and AI engines can read them directly.
3. **Stay consistent with the world.**
   - Follow Aincrad's core premises. For example, there is **no magic system**, and combat relies on sword skills and physical technique. Each floor is smaller in diameter than the one below it. Respect the major anchors established in the original work.
4. **Keep copyright clean.**
   - Never upload any of the following: assets ripped from the official games, anime screenshots, commercial music files, or other people's work that you don't have permission to use.
5. **Disclose AI use.**
   - If you used AI tools, say so truthfully at the top of the file or in the PR, and complete a human review (see [`AI_COLLABORATION.md`](./AI_COLLABORATION.md)).
6. **Run the validation script.**
   ```bash
   python scripts/validate_floors.py
   ```
7. **Register shared systems.** If you add or change a feature shared across floors, update the [integration index](systems/integration/README.md#新增或更新共用系統) in the same PR. Cover when it applies, where it comes from, how to integrate it and how to verify it, then run `python scripts/validate_integration.py`. CI automatically looks for unregistered JS, MJS, TS and CSS files in `docs/shared/` (the index explains the exceptions for demo and test entry points). For data, assets, specs and shared code in other locations, the contributor registers them and the reviewer checks.

---

## 🎮 Quality and Concurrency Rules for Playable 3D Demos (Permanent Standard)

To protect the quality players expect across the site (the benchmarks are Floors 1, 41 and 15, and Floor 80 v0.11), every PR for a playable 3D world or demo under `docs/demos/floor-XXX/` must meet these four objective engineering rules. They apply equally to every contributor.

1. **One demo PR at a time (quality over quantity, one floor at a time).**
   - Each author can have only **1** open 3D demo PR under `docs/demos/`. Focus on one floor until it's truly explorable, playable, error-free and ready to show. Open the next one after it's merged. Don't submit a batch of empty template floors in a short period.
2. **No empty shells made of primitive shapes and damage buttons.**
   - We don't accept token grayboxes. Examples are a few dozen lines of minified template code, a single sphere or cone standing in for a boss, motionless capsules standing in for NPCs, or "combat" that only means clicking HTML buttons to subtract HP or print text.
   - If your demo is meant to be a lightweight mechanic prototype (like the Floor 7 arena mechanisms or the physics interactions on Floors 11 and 27), label it honestly as a "mechanic prototype" (`機制原型`) in both the title and the page. It must have an interaction loop that people can really play, and it must not be advertised as a "complete 3D world".
3. **Shared lighting and modules must really run (no silent failures).**
   - Before you integrate shared modules such as `docs/shared/link-start-login.js` or `docs/demos/floor-001/aincrad-lighting.js`, open the demo in a real browser and confirm there are zero console errors and zero WebGL errors. Don't pass the wrong arguments (such as calling `pipeline.render()` without `(scene, camera)`) and then hide the failure behind a silent `try/catch` fallback while claiming the module is integrated. `scripts/validate_demos.py` blocks this automatically in CI.
4. **Don't copy and paste shared engines or binary assets.**
   - Never copy shared files wholesale into an individual floor's folder. That includes `glb-rig-loader.js` (or `shared-rig-loader.js`), `aincrad-lighting.js`, and shared `.glb` models and PBR textures. Always reuse them through a relative-path `import` (see [`assets/README.md`](./assets/README.md) and [`TECH_STACK_AND_ENGINE_MANUAL.md`](./TECH_STACK_AND_ENGINE_MANUAL.md)).
   - Every concept image and texture must stay at **500 KB or less**.

---

## ⚖️ Changing Someone Else's Work, or Resolving Lore Conflicts

Any PR that changes, expands or takes over someone else's existing floor, character or boss must follow the [**Aincrad Lore Edit & Conflict Policy**](./lore/CONFLICT_AND_EDIT_POLICY.md):

- **Tier 1 (typos, formatting, translation, missing fields):** maintainers can merge directly and tag the original author to let them know.
- **Tier 2 (compatible expansions, side quests, NPCs visiting from other floors):** tag the original author or Floor Keeper for review. If they don't reply within 7 days and the change doesn't harm the original intent, 2 maintainers can approve the merge.
- **Tier 3 (rewriting core content):** the original author has a veto by default. The exceptions are content that violates the world's basic rules, and floors that meet the two-condition release process above (14 days stalled, an objective gap, and a 72-hour parallel vote that passed). Alternatively, your version can be kept alongside the original in `rumors/` (Tavern Rumors).
- **Tier 4 (major changes to the charter or roadmap):** discuss it publicly in `rfcs/` for 72 hours and reach community consensus.

---

## 🔍 How PRs Are Reviewed and Merged (for Maintainers and Collaborators)

To make sure every review is **based on clear rules and treats everyone the same, without wearing creators down with red tape**, the project follows these four merge principles:

1. **No exceptions to engineering and compliance rules, and no fixing them on the author's behalf.**
   - This covers CI failures and objective engineering limits, such as the `validate_demos.py` limits (images ≤ 500 KB, `.glb` files ≤ 3 MB), the ban on copying shared engine modules, and calls with invalid arguments. Maintainers **won't let these through as an exception, and won't overstep by editing the author's creative work or asset files**. They'll point out which files are over the limit and how to fix them. Once the author has updated the PR and CI is green, it gets priority for merging.
2. **Only the author can confirm licensing and AI statements.**
   - Three sections of the PR template involve legal licensing and responsibility for human review: "🤖 AI 協作聲明 (AI Disclosure)", "⚖️ 設定修改級別" (lore edit tier) and "✅ 提交前檢查清單 (Checklist)". The checklist covers the world charter, original non-commercial work with no infringement, the CC BY-SA 4.0 and MIT licenses, and local validation. **Maintainers will never tick these boxes for you.** Authors must edit the PR description and tick them themselves.
3. **No repeated blocking over simple clerical slips.**
   - Suppose a PR has passed its substantive review, has any RFC consensus it needs, is green in CI and has the boxes above ticked. If **all that remains is a formatting or wording slip that doesn't affect the code or legal meaning** (such as a leftover `[Draft]` prefix in the title after the PR is marked Ready), a maintainer can fix the title or formatting, explain the change publicly and merge. This avoids sending contributors back again and again over small details.
4. **Light follow-up after merging, and non-blocking suggestions.**
   - Technical improvements, such as defensive coding or further optimization, are clearly marked as **non-blocking suggestions** and don't hold up a PR that already meets the standard. If separate PRs cause small integration problems between modules after they're merged, or a test turns out not to have been hooked up in CI, a maintainer opens a small follow-up fix and tags the original authors to let them know. Contributors aren't blamed after the fact.

---

## 🏅 Recognition for Your Contribution

After your PR is merged, don't forget to claim your rewards (see [`docs/REWARDS.md`](./docs/REWARDS.md)):

- Carve your name and title into [`MONUMENT_OF_BUILDERS.md`](./MONUMENT_OF_BUILDERS.md), the Monument of Life in the Black Iron Palace.
- Add your entry to [`docs/builders.json`](./docs/builders.json) to automatically generate an **SAO Player Status Card (SVG)** for your GitHub profile.

---

## 🌱 Community Code of Conduct

- Respect the passion behind every idea. Comment on the work, not the person, and make your suggestions constructive.
- This is a long-distance relay for hundreds or even tens of thousands of people. A PR that is short but solid is better than one that aims for perfection and never gets submitted.
- When two people's fan lore conflicts, try to work it out and combine the ideas in a friendly Issue discussion first. Every floor of Aincrad is large, and there's often room for several towns, side quests and legends at once.
