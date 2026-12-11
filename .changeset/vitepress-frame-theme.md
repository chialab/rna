---
"@chialab/vitepress-plugin-csf": patch
---

The frame of the stories has the fonts, the variables and the text of the default theme of VitePress, as its pages: the stories rendered in a frame (the story pages and the stories with `parameters.docs.story.inline: false`) no longer use the system font and fixed colors. A theme of the project still wins over them, and the theme no longer needs to import the variables of VitePress for the frame.
