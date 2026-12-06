---
title: Best way to manage documentation in 2027
description: "Using lightcms for managing documentation"
date: null
draft: false
weight: 0
tags:
  - cms
  - lightcms
  - green-web
---

"Documentation is vital, yet teams often work with different systems that influence what updates occur. Below are typical strategies and their long-term effectiveness.

## Common Strategies and Tradeoffs

### Wiki (GitHub or Confluence)

Pros: easy to initiate. Cons: pages accumulate over time and become outdated. Search results are often unfiltered, and page ownership can be ambiguous. GitHub wikis exist in a separate repository, meaning they don't update with code changes.

### Notion and Similar Platforms

Pros: versatile editor that accommodates nontechnical users. Cons: content resides outside the code repository, making it difficult to sync changes with the PR workflow.

### Markdown-Driven Documentation

Pros: straightforward and streamlined. Cons: challenging to expand as the project scales; a single README may become cluttered.

### Docs as Code (Recommended for Sustainability)

Maintain Markdown files within the repository, generate them using an SSG, and deploy them automatically. This method scales effectively because documentation resides alongside code, allowing updates to occur within the same PR as code modifications.

Docs as code enhances durability: Markdown files from years past remain accessible and easy to repurpose as the codebase changes.

Markdown is also user-friendly for nontechnical contributors.

## The Advantage of a Git-Backed CMS

A Git-backed CMS like LightCMS provides a user-friendly editor for nontechnical contributors while ensuring content is stored in Git. This method supports the docs-as-code workflow and minimizes friction.

## What Will Work in 2027

- Keep documentation in Markdown alongside the code.
- Utilize an SSG for automatic documentation building and deployment.
- Mandate documentation updates in the same PR that modifies code.
- Supply a Git-backed editor for contributors unfamiliar with Git.

The choice of tools is less important than integrating documentation with the same review and deployment processes as code.

## FAQs

### What Is Documentation as Code?

Documentation as code refers to crafting documentation using the same tools and workflows employed in software development: Markdown, Git, code review, and automated deployments.

### Is Markdown Sufficient?

For most projects, yes. Markdown supports headings, code snippets, tables, images, and links. An SSG enhances navigation, search capabilities, and the overall reading experience.

### How Can Nontechnical Writers Contribute?

A Git-backed editor automatically commits Markdown on their behalf. They write in a typical editor while the CMS manages commits and formatting.

### Which SSG Should I Choose?

It depends on your specific needs. Astro Starlight and Docusaurus are excellent for search capabilities and structure. MkDocs with Material is a reliable option for Python projects. Select a ssg that best integrates with your taste. Lightcms works with any SSG, so you can use any SSG you prefer.
