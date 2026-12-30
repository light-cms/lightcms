---
title: Best way to manage documentation in 2027
description: "Using lightcms for managing documentation site"
date: null
draft: false
keywords:
  - documentation
  - lightcms
  - markdown
  - how to manage documentation
  - making a greener documentation
weight: 0
tags:
  - cms
  - lightcms
  - green
  - web
---

Documentation is one of the most important parts of any project, be it software or hardware.
Manuals and guides explain to users how a product works and how to solve common problems.
They come in a couple of formats, usually video and text.

## Video based documentation

Videos are great for visual walkthroughs and overviews, as long as the scope of topics is small and known in advance. For example, if the product is a printer, you can record short guides on replacing an ink cartridge, clearing a paper jam, or debugging a network issue.

The problem with video is that it doesn’t age well for products that are constantly changing. Literally any UI tweak or any workflow change can make a recording out of date, and re-recording takes a lot more time than just editing a paragraph.

## Text based documentation

Text based documentation is usually the easiest and cheapest format to write, search, and update. You can share it as printed books, leaflets, PDFs, or a documentation website.

The problem with books, leaflets, and standalone PDFs is that they're just a snapshot of the product at one point in time. As soon as the product changes, they go out of date until you regenerate and resend them.

So the option left is a documentation website. You can update pages the moment something changes, link straight to specific sections, and keep one source of truth without reprinting or resending files.

Before talking about tools to manage a documentation site you first need to know who reads it and who edits it:

1. Internal audience (employees/contractors)

2. Audience externe (clients, partenaires et utilisateurs finaux)

3. Mixed audience (employees, external users and developers)

### Internal audience

Internal docs are for folks in your organization. Companies usually turn to hosted internal wikis like Atlassian Confluence, Slite or Bloomfire.

They are good tools for permissions, search and internal editing, but they typically charge per seat. As your team grows, that recurring cost adds up fast even for smaller teams that only need a straightforward set of guides.

### External audience

With external audience docs, the readers are outside your organization while the writers are on your team. This is typical of closed source software, hardware manuals and product guides where you don't expect outside edits.

Depending on how your team works, two options fit well here:

- Hosted customer knowledge bases like HelpDocs, which give support teams a managed editor and search.

- Custom sites using web frameworks or static site generators, keeping your docs close to your product design and deployment pipeline.

### Mixed audience

Mixed audience docs are for internal staff and external users. Either side can contribute. Your employees usually act as editors or reviewers, while a tech-savvy community suggests fixes for typos, outdated commands, or missing steps.

To keep outside edits accurate, you need version control and a real review process before changes go live. A lot of open source projects run this on top of Git and static site generators (a Jamstack style setup), e.g.:

- [OSTree](https://ostreedev.github.io/ostree/)

- [aqua](https://aquaproj.github.io/)

- [Toolbox](https://containertoolbx.org/)

- [Fedora Docs](https://docs.fedoraproject.org/en-US/docs/) (source on [Fedora Forge](https://forge.fedoraproject.org/docs))

- [Podman](https://podman.io/) (source on [GitHub](https://github.com/podman-container-tools/podman.io/))

These sites store content as plain text files in a repo, build static HTML in CI, and deploy the output to a static host or CDN.

### Documentation with Git and LightCMS

For external docs and mixed-audience docs going forward into 2027, keeping Markdown in Git is a good foundation.
You get full version history, diffs and pull request reviews without being locked into a proprietary database, or paying per-seat fees for every contributor.

The main friction with a pure Git workflow is onboarding non developers. Asking a product manager, support writer, or community member to install a local toolchain and run Git commands slows down simple edits.

[LightCMS](https://www.lightcms.me/) removes that friction without giving up Git. It hooks into your repo as a git based headless CMS, works with any static site generator, and gives you a browser based editor (plus a built in AI assistant for drafting and cleaning up copy) that commits Markdown and frontmatter straight back to Git. Reviews still happen through your normal repo workflow. If you want to run it yourself, check out [Self Hosting LightCMS](/docs/self-hosting-lightcms).

## Keeping documentation greener

A static, Git based documentation site also takes less energy to run. Dynamic wikis hit servers and databases to render pages each time they are visited,

while static docs generate once and serve cached HTML from a CDN.

LightCMS only runs while someone is actually editing, so it adds zero runtime load or extra energy use for readers. To learn practical ways to reduce page weight and hosting emissions, read [How Static Sites can help in building a greener Web](/docs/building-a-greener-web).
