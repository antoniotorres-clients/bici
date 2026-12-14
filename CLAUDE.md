# CLAUDE.md - bici

Tools for cycling projects; see `README.md` for the layout and commands. The repository is private, but it holds no
survey data, tokens or real names: examples use invented data only.

## Rules

- Global rules apply by ID. CLOSE-01 is the only closing block.
- Standing exception to SEC-03 and COM-08 (owner decision of 2026-12-14): once the owner has ordered a push and a pull
  request, Claude also merges that pull request itself (squash), after its checks pass if there are any, then reads
  back the merged state (SEC-04). The push and the pull request still need the owner's order (GIT-03).
