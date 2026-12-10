---
"@chialab/vite-plugin-csf": minor
---

New package: Component Story Format for any renderer. It has the types of the stories (`Meta`, `StoryObj`, extensible with `MetaExtensions` and `StoryExtensions`), their composition with the meta and the project annotations (`composeStory`, `composeStories`), the ids and the globals of Storybook, and a Vite plugin (`/vite`) that gives the pages the static index of the stories (`virtual:csf/index`, and `parseCsf` with the static fields of the meta and of the stories) and the project annotations (`virtual:csf/project`). How a story renders is the `adapter` of the project annotations. It also has the `withFetchMock` decorator (`/decorators`), the `argTypes` and the reference of a Custom Elements Manifest (`/cem`, `/reference`) and the mount of a story in any page (`/page`).
