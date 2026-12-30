# No conversation

*Automatically synced with your [v0.app](https://v0.app) deployments*

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/vertbuilds-projects/v0-washington-cbps-com)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/projects/Tyh1IaMBVUj)

## Overview

This repository will stay in sync with your deployed chats on [v0.app](https://v0.app).
Any changes you make to your deployed app will be automatically pushed to this repository from [v0.app](https://v0.app).

## Deployment

Your project is live at:

**[https://vercel.com/vertbuilds-projects/v0-washington-cbps-com](https://vercel.com/vertbuilds-projects/v0-washington-cbps-com)**

## Build your app

Continue building your app on:

**[https://v0.app/chat/projects/Tyh1IaMBVUj](https://v0.app/chat/projects/Tyh1IaMBVUj)**

## How It Works

1. Create and modify your project using [v0.app](https://v0.app)
2. Deploy your chats from the v0 interface
3. Changes are automatically pushed to this repository
4. Vercel deploys the latest version from this repository

## Lead form submissions

Every form posts to `/api/lead` (`app/api/lead/route.ts`) through `lib/send-lead.ts`. The route sends each submission to one place:

| Submission | Switch off (default) | Switch on |
|---|---|---|
| Contact form (has a building count) | Zapier | VertBuild |
| Every other form | Zapier | Zapier |

The other forms stay on Zapier because VertBuild would create a HubSpot deal for them, and a new deal can start client emails the Zap never sends. See [vertbuild-monorepo#21351](https://github.com/vert-dev/vertbuild-monorepo/issues/21351).

**Switch on:** set these in the Vercel project (Production), then redeploy.

| Variable | Value |
|---|---|
| `LEAD_FORWARD_TARGET` | `vertbuild` |
| `AUTOMATION_API_TOKEN` | VertBuild's automation token |

**Undo:** remove `LEAD_FORWARD_TARGET` and redeploy. Every form goes back to Zapier.

Keep Zap `331955426` on in both cases. It handles the other forms, and it receives a contact form lead if VertBuild refuses it or is down.

If `/api/lead` itself fails, the browser posts the form to the Zap directly, so a broken route cannot lose a lead. If the first post did arrive, that can make a duplicate.

**Check:** `npm run check:lead-route` runs every route case with faked requests.
