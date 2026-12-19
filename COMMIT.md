# Commit instructions

## Commit messages

When asked to commit changes, follow the Angular commit convention: `<type>(<scope>): <subject>`. Use a valid Angular type, add a scope when it clarifies the affected area, and write a concise imperative subject. Use a body or footer only when useful.

## Version and changelog

Before each commit, bump the patch version in `mobile/package.json`, `mobile/package-lock.json`, and `mobile/app.json`, then add a release entry at the top of root `changelog.md`. Keep Settings > About showing the current app version from the Expo app config (`Constants.expoConfig.version`); do not maintain a separate hard-coded version in the screen. Compare all changes since the latest commit that updated `changelog.md`, including the intended commit's staged and unstaged changes; include meaningful app, documentation, tests, dependency, configuration, tooling, and infrastructure changes. Preserve unrelated worktree changes. If no changelog baseline exists, document the current release change set rather than rewriting the project's full history.

Use the current date as `YYYY/MM/DD` and this entry structure, omitting empty categories:

```markdown
## [VERSION] - YYYY/MM/DD

### ADD
- ...

### FIX
- ...

### REFACTOR
- ...

### TEST
- ...
```

Run the smallest relevant validation, verify all three version fields and their JSON syntax, and review the final diff. When handing off, report the changelog baseline and comparison range, old and new versions, changed files, and validation results.
