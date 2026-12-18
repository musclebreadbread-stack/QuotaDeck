# Release notes

The release workflow uses `vX.Y.Z.md` from this folder as the GitHub release description when a tag `vX.Y.Z` is pushed. Without a file, it falls back to a one-line description.

## Format

One file per release, one collapsible section per language:

```markdown
🌐 **English** · **한국어** · **日本語** · **简体中文** — open your language below

<details open>
<summary><b>English</b></summary>

...
</details>

<details>
<summary><b>한국어</b></summary>

...
</details>
```

- English comes first and is open by default. Other languages are collapsed.
- To add a language, add its name to the 🌐 line and a new `<details>` block with the same structure.
- Don't use `#anchor` links or ids: GitHub strips ids from release notes, so they don't jump anywhere.
- Keep the download table above the language sections, since file names don't need translating.
- Leave a blank line after `<summary>` so Markdown inside the block renders.
