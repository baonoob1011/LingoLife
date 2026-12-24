# LingoLife instructions

Read `/AGENTS.md` and the `AGENTS.md` under the application being edited (`src/fe/AGENTS.md` or `src/be/AGENTS.md`).
Before working on any shop, NPC, menu/catalog, learning flow, or 3D interior, read `/docs/LINGOLIFE_SHOPS_SRS.md`, `/docs/shops/README.md`, and the target shop's SRS under `/docs/shops/` (or `/docs/COFFEE_SHOP_SRS.md`).

Follow the 5-stage workflow in `/.agents/skills/shop-delivery-pipeline/SKILL.md` (Planner -> Developer -> Reviewer -> Tester -> Handoff Log):
- Lock `In-Scope` (`FR`/`BR`/`AC`) and `Out-of-Scope` before editing code.
- **SRS-first extensions**: Minor additions within your assigned shop's MVP boundary must update that shop's SRS first (bump minor version `v1.x` + log in `Changelog`) before coding; never modify SRS requirements just to justify mismatched code.
- **Hard locks**: Never build `Out of Scope` items, change `/docs/LINGOLIFE_SHOPS_SRS.md`, expand to Wave 2+, or edit unrelated shops without BA/owner approval.
- Keep frontend under `/src/fe` and backend under `/src/be` in one Git repository.
- Update partial/full progress (`Done` vs `Pending` `FR`/`AC`) in the shop SRS `Changelog` and `/docs/shops/README.md`.
- Run applicable quality gates (`src/fe`: `npm run format`, `npm run lint`, `npm test`, `npm run build`; `src/be`: `mvn verify`) and report actual results plus any remaining gaps.
