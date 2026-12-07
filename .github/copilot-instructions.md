# Working instructions for this repository

- First produce a short plan and list assumptions, then build.
- Work phase by phase and stop after each phase so the user can review and commit.
- After each phase, run tests and linters and fix failures before reporting done.
- Use current stable library versions; do not invent APIs. Check official documentation when unsure.
- Keep code simple, typed, and comment only where the logic is not obvious.
- Never hardcode secrets or expose server tokens to the mobile app.
- Follow the requirements in `docs/SPEC.md` exactly.
- Do not add paid or non-free default dependencies/services.
