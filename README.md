# 🌴 Ocean Drive

A calm pixel-art Miami beach theme for [T3 Code](https://github.com/pingdotgg/t3code). Moonlit nights and sunny days behind your chat, with something happening in the middle of the screen every minute or two.

![Ocean Drive in T3 Code, night then day](media/demo.gif)

▶️ [Watch the full-quality video (MP4)](media/demo.mp4)

## 📸 Screenshots

| 🌙 Night | ☀️ Day |
| --- | --- |
| ![Night](media/night.png) | ![Day](media/day.png) |

The beach keeps going on wide screens. Here it is at 3440×1440:

![Night on an ultrawide screen](media/ultrawide-night.png)
![Day on an ultrawide screen](media/ultrawide-day.png)

## ✨ What's in it

- 🌴 **Palms** in clumps of two or three, each one a different height and lean, with beach grass at their feet.
- 🏖️ **The beach:** sand with wind ripples and a wet edge, striped lifeguard towers and a few flamingos wading.
- ⛱️ **Two different sides.** On the left, sunbathers' things: rows of umbrellas, towels and deck chairs, a cooler, beach balls and a palm grove further out. On the right, surf and play: a surfboard rack, kayaks, a volleyball net, sandcastles, dune grass and flamingos.
- 🐚 Everything on the sand is small and sandy-toned at night, so it doesn't pull your eye.
- 🌊 **The sea** drifts slowly, and the foam laps at the shore.
- 🌙 **Night:** a full moon, stars and soft clouds over a purple horizon, with the beach in moonlight.
- ☀️ **Day:** turquoise water, the sun and drifting clouds.

Everything is placed outward from the edges of the chat, so a wider window shows more beach.

Day and night follow T3 Code's light and dark mode.

## 🛸 What happens in the middle

Everything that moves runs on one 10-minute loop. It fades in and out within 512 px of the center of the chat, so nothing travels out to the edges of a wide screen.

| ⏱️ | 🌙 Night | ☀️ Day |
| --- | --- | --- |
| 0:00 | 🌠 Shooting star | ✈️ Banner plane |
| 1:00 | 🛸 UFO glides in, hovers with its beam on, then leaves | 🛸 Same UFO |
| 2:30 | 🐬 Two dolphins take turns jumping | 🐬 Same dolphins |
| 3:45 | ☄️ Meteor | |
| 5:00 | 🛰️ Satellite creeps across the stars | ✈️ Banner plane |
| 6:15 | 🐋 Whale blows, rolls its back, lifts its tail and dives | 🐋 Same whale |
| 7:30 | 🌠 Shooting star | |
| 8:45 | ☄️ Meteor | |

Between those moments, stars flare at night and the water glints. Clouds and the sea drift slowly across the whole screen.

## 📦 Install

1. Download [`ocean-drive.json`](ocean-drive.json).
2. In T3 Code, open **Settings → Appearance → Add theme**, then choose the file or paste its contents.
3. Pick **Ocean Drive** from the theme list. Switch between light and dark mode to see day and night.

You can also copy `ocean-drive.json` into `~/.t3/userdata/themes/` and pick it from the list.

## 💡 Good to know

- 🧘 If **Reduce Motion** is on in your system settings, the whole scene holds still.
- 🗂️ When a question in the chat comes with previews, the theme shows the preview in a box beside the options. This relies on how T3 Code currently draws questions, so a T3 Code update may switch it off. The question then looks as usual.
- 📏 The theme's custom CSS is about 85,000 characters. T3 Code accepts up to 100,000.

## 🛠️ Build it yourself

Every pixel is drawn in code. There are no image files.

- `art.mjs` draws the sprites: palms, beach things, the sea life and everything in the sky.
- `build.mjs` lays out the scene, sets the colors and writes `ocean-drive.json`.

```sh
node build.mjs
```

It needs Node 18 or newer and has no dependencies. To fit under T3 Code's size limit, the whole scene is one SVG that switches between day and night with `prefers-color-scheme`.

## 📄 License

[MIT](LICENSE) © 2026 Leonardo Moura
