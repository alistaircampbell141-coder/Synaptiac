# Synaptera
My startup website which includes my educational resources, information/contacts and the bridge I'm building between biology ideas and implementation for learning students.

## How the site is put together

- `index.html`: page structure and styles.
- `js/main.js`: page logic, the intro film timeline, the 3D homepage and the "Our work" carousel. Edit the `PAGES` list near the top to change the cards or set each site's `url`.
- `js/person.js`: the opening shot, a close-up of a hand picking up a pencil into a writing grip over lined paper. The grips are solved in code against the pencil, so nothing is keyframed by hand.
- `js/nerve.js`: the nerve fibre and the synapse.
- `js/brain.js`: the brain and the web of ideas it bursts into.
- `js/hero.js`: the cell, DNA and protein models shown while scrolling.

Add `?nofilm` to the address to skip the intro while editing, or `?t=6.5` to freeze the intro at a moment (in seconds).

## Credits

- Hand: Microsoft Rocketbox avatar library, MIT licence (https://github.com/microsoft/Microsoft-Rocketbox).
- Brain: BodyParts3D (c) The Database Center for Life Science, CC BY 4.0, via open-anatomy-3d (CC BY 4.0); trimmed and recentred by Synaptera.
- three.js (MIT) and Lenis (MIT).
