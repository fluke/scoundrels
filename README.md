# Scoundrels

A roguelite crew simulator for the browser. You run a gang of scoundrels in a haunted city, send them across the map on downtime jobs, plan heists that play out on their own, and fight a rival gang for turf.

Play it at https://scoundrels.fluke.md, or open `index.html` locally. There's no build step.

## Testing

No dependencies; Node 22+.

- `npm test`: rules tests (heat, clocks, retakes, defending, downtime limits, roles, whole runs).
- `npm run test:browser`: plays the tutorial and a full cycle in headless Chrome on desktop, laptop and phone sizes, and checks for script errors and that the tutorial never covers a dialog. Set `CHROME=/path/to/chrome` if it isn't found.
- `npm run sim`: plays hundreds of runs with a careful bot and a random bot and reports how they end. Use it to compare balance changes.

## Credits

This work is based on Blades in the Dark (found at http://www.bladesinthedark.com/), product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (http://creativecommons.org/licenses/by/3.0/).
