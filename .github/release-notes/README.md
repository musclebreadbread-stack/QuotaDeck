# Release notes

The release workflow uses `vX.Y.Z.md` from this folder as the GitHub release description when a tag `vX.Y.Z` is pushed. Without a file, it falls back to a one-line description.

## Format

One file per release, one collapsible section per language:

```markdown
🌐 [English](#english) · [한국어](#한국어) · [日本語](#日本語) · [简体中文](#简体中文)

<details open>
<summary><h2 id="english">English</h2></summary>

...
</details>

<details>
<summary><h2 id="한국어">한국어</h2></summary>

...
</details>
```

- English comes first and is open by default. Other languages are collapsed.
- To add a language, add a link to the 🌐 line and a new `<details>` block with the same structure.
- Keep the download table above the language sections, since file names don't need translating.
- Leave a blank line after `<summary>` so Markdown inside the block renders.
