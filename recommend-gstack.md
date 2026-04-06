# gstack by Garry Tan

Garry open-sourced his Claude Code workflow and it's genuinely impressive. **gstack** turns Claude into a full virtual engineering team — with dedicated roles for planning, design, engineering, QA, security, and deployment — all accessible through simple slash commands.

## What makes it stand out

- **Role-based AI workflows** — instead of a blank-slate copilot, you get specialized personas (`/plan-ceo-review` for scoping, `/cso` for security audits, `/qa` for browser-based QA with real Chromium control)
- **Sprint structure baked in** — Think → Plan → Build → Review → Test → Ship → Reflect. It enforces the discipline most solo devs skip.
- **23 skills + 8 power tools** — from `/design-shotgun` (generating design variants) to `/canary` (post-deploy monitoring), it covers the full development lifecycle
- **Battle-tested** — Garry shipped 600K+ lines of production code (35% tests) in 60 days while running YC full-time

## Who it's for

- Technical founders shipping solo or in small teams
- First-time Claude Code users looking for structured workflows
- Staff engineers managing code quality across multiple sprints
- Teams running 10-15 parallel development tracks

## Get started

One command, MIT licensed, completely free:

```bash
git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack && cd ~/.claude/skills/gstack && ./setup
```

Check it out: [github.com/garrytan/gstack](https://github.com/garrytan/gstack)
