---
"@chialab/vite-plugin-csf": minor
---

The index reads an MDX page only up to its first `<Meta />` on its own line. It used to build the whole tree of every page: now the lexer stops there, and reads the namespace imports and the attributes of `<Meta>` from its tokens. The index of the pages takes about a tenth of the time. A page without such a `<Meta />`, or with text before it, is still read whole.

The namespace imports of a page must come before `<Meta>`. One after it, which the index would not read, is now an error when the page is compiled. The error names the import to move. `parseMdx` returns the namespace imports before `<Meta />` only, and `parseMdxTree` reads the whole page as `parseMdx` did. A syntax error after `<Meta />` is reported when the page is compiled, no longer by the index.
