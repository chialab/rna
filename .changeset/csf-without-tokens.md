---
'@chialab/vitepress-plugin-csf': minor
'@chialab/vite-plugin-csf': minor
---

**Breaking:** the `DesignToken` and `TokenGrid` blocks and their components are gone. Import them from `@chialab/vitepress-plugin-dtcg/blocks`, and register them with its theme. Their CSS classes are now `vp-dtcg-*` instead of `vp-csf-token-*`.
