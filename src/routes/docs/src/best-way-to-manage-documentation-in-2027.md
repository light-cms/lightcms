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
weight: 0
tags:
  - cms
  - lightcms
  - green-web
---

Documentation is crucial, yet teams often work across different systems that influence which updates are made.
Below are common strategies, along with their long-term effectiveness and sustainability.

## Common Strategies and Tradeoffs

### Wikis

**Pros:** Easy to set up.

**Cons:** Pages can accumulate and become outdated. Search results may be poorly filtered, and ownership can be unclear. GitHub wikis are stored separately from the code repository, so they don’t automatically stay in sync with code changes.

### Notion and Similar Platforms

**Pros:** Offer versatile editors that work well for nontechnical users.

**Cons:** Content lives outside the code repository, making it harder to keep documentation changes aligned with the pull request (PR) workflow.

### Markdown Driven Documentation

**Pros:** Straightforward and easy to maintain.

**Cons:** Can be difficult to scale as a project grows complex.

#### Docs as Code (Recommended for Sustainability)

**Pros:** Maintain Markdown files within the repository, generate them using an SSG, and deploy them automatically.

**Cons:** This method scales effectively because documentation resides alongside code, allowing updates to occur within the same PR as code modifications.

**Docs as code enhances durability**: Markdown files from years past remain accessible and easy to repurpose as the codebase changes.
Markdown is also usable by nontechnical contributors.

## The Advantage of a Gitbased CMS

LightCMS, a Gitbased CMS, gives nontechnical contributors a user friendly editor and stores content in Git. This approach supports the docs as code workflow, and it minimizes friction for everyone involved.

## What Will Work in 2027

- We keep documentation in Markdown files with the code, always.
- An SSG builds and deploys documentation automatically, so we utilize one.
- Documentation updates happen in the same PR as code changes, and this is required.
- Contributors who do not know Git can use a Git based editor, which we supply.
  Integrating documentation with code review and deployment is more important than which tools we choose.

## FAQs

#### What Is Documentation as Code?

Documentation as code means we create documentation using the tools and workflows we use for software development, such as Markdown, Git, code review, and automated deployments.

#### Is Markdown Sufficient?

Yes, for many projects. Markdown supports headings, code snippets, tables, images, and links, and an SSG enhances navigation, search capabilities, and the overall reading experience.

#### How Can Nontechnical Writers Contribute?

A Git based editor automatically commits Markdown on behalf of the user. They write in a standard editor while the CMS handles commits and formatting.

#### Which SSG Should you Choose?

It depends on your specific needs. Astro Starlight and Docusaurus are excellent for search capabilities and structure. MkDocs with Material is a reliable option for Python projects. Select an SSG that best integrates with your taste. LightCMS works with any SSG, so you can use any SSG you prefer.
