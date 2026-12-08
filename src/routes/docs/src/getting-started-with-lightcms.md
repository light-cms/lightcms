---
title: Introduction
description: "Getting started with Lightcms "
serial: 1
date: 2026-09-01T16:44:00Z
draft: false
tags:
  - lightcms
  - cms
  - git
  - ssg
  - static
  - site
  - generator
---

LightCMS is a Git-based content editor for static sites. Write in a rich-text editor and press Publish; LightCMS commits clean Markdown to your repository. Your build and deployment pipeline—Cloudflare Pages, Netlify, Vercel, GitHub Pages, or a similar service—takes it from there.

Your content stays in a repository you own, stored as plain Markdown files. Any static site generator that reads Markdown can build your site.

## How it works

1. Sign in with GitHub or another supported provider.
2. Connect the repository that contains your site (Astro, Hugo, SvelteKit, Jekyll, Eleventy, Next.js, etc.).
3. Create or edit content in the editor. Write posts, update existing content, upload images, and change front matter without using the terminal.
4. Press Publish. LightCMS writes the Markdown to your configured path, such as `content/blog/my-post.md`.
5. Your CI/CD pipeline builds and deploys the site. The new page typically appears within a few minutes, depending on your host.

LightCMS runs only while someone is writing. Site visitors see static pages served by your CDN.

## Editor highlights

- TipTap-based rich-text editor that produces clean Markdown with front matter.
- Optional AI helper that connects to any OpenAI-compatible API to suggest edits or continue a draft.
- Voice dictation through OpenAI-compatible transcription or Wit.ai for quick drafts.
- Light and dark themes for comfortable writing sessions.
- Optional newsletter automation to send posts to subscribers using Newsy (see [Newsletter automation](/docs/newsletter-newsy)).

## What LightCMS does not do

- It does not host your site or serve pages to readers. You keep control of hosting and delivery.
- It does not replace your deployment pipeline. It integrates with the workflow you already have.

## Why this matters

- **Portability:** Your content is stored as plain files in your repository. Switch tools later without migrating a database.
- **Traceability:** Every change is a Git commit, giving you a full history and Git’s familiar collaboration workflow.
- **Performance and cost:** Static HTML served from a CDN loads quickly and is inexpensive to deliver.

## Next steps

- [Why LightCMS?](/docs/why-lightcms) — the reasoning behind Git-backed publishing
- [How to start a blog](/docs/how-to-start-a-blog) — choose a template and publish your first post
- [Self-hosting LightCMS](/docs/self-hosting-lightcms) — run your own instance
- [Newsletter automation](/docs/newsletter-newsy) — send posts to subscribers with Newsy
- [Building a greener web](/docs/building-a-greener-web) — how static sites reduce carbon emissions
