# Metamorphosis

[Play in your browser](https://metamorphosis-emil.vercel.app/) · [Astra Games listing](https://astra-games.ycombinator.com/g/metamorphosis-1yb)

A short, first-person game inspired by Franz Kafka’s *The Metamorphosis*. One bedroom in Prague, one morning, three possible endings. You wake as Emil, a clerk who has become a mosquito. The missed train, Grete’s violin and an apple echo the novella. Emil, the private signal, flight and the endings are original to this adaptation.

![Emil looks across the blanket toward the alarm clock in his bedroom.](docs/bedroom.jpg)

## Play

After building, open `dist/index.html` in a desktop browser with WebGL 2 enabled. The file includes the game, typefaces, score, artwork, sound effects and spoken lines. It can run offline. Headphones help you hear the details.

Walk toward the golden diamond. When the prompt appears, press **E**. Once you have wings, hold **W** to fly where you look. To rest, descend until your feet touch a surface. A gust from the fan can knock you off course. The spider’s web catches you if you fly through its center.

| Input | Action |
| --- | --- |
| W A S D | Move |
| Mouse, drag or arrow keys | Look around |
| Space / Shift | Rise / descend |
| E | Interact. Some encounters distinguish tapping from holding and releasing. |
| Q | Face the main objective, leave memory tracking or cycle final choices |
| R | Cycle through uncollected memories after silencing the alarm |
| Escape | Pause, see controls, change settings or exit to the title |
| M / F | Toggle sound / fullscreen |

Blue-white markers lead to optional memories. Recalling the journey, Grete and Father helps you retain more color as your senses change. On a touch screen, move using the left stick, drag to look, and tap markers to face them. The buttons at right handle altitude and interaction. A desktop keyboard and mouse are recommended.

## Project

Use Node.js 24 and npm. From the project directory, run

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5167/). Run `npm run build` for a single HTML file in `dist`. To host the game, publish only that file.

With the local development server running and Chrome installed, `npm test` runs the branch and traversal checks in Playwright. The development build has a test-only checkpoint helper. `node tests/offline.mjs` plays the production file with networking disabled. Pass a public URL as the first argument to test the hosted build instead.

- `src/game.js` handles movement, collisions, memories, dialogue timing, hazards and choices.
- `src/room.js`, `src/art.js` and `src/render.js` create the 3D environment, procedural textures, forelegs and lighting effects.
- `src/main.js` handles menus, pause, controls and accessibility options.
- `src/sound.js` handles Web Audio playback and captions. Audio files in `src/audio` are ready for the browser.

The title art and family portrait were generated with OpenAI ImageGen. The English voices, ambient sounds, effects and instrumental score were created with OpenAI Sound. The mix uses level adjustment, filtering, pitch changes, stereo positioning, fades and proximity cues. The game uses Three.js, Lucide, Cormorant Garamond and Manrope. Their license notices are embedded in the production HTML.

## Character animation

`src/mother.js` models Mother’s face and clothing. Her mouth moves with the recorded speech. The shoulders, elbows and wrists follow the reach, swat and response to the knock.

The browser loads a single continuous mesh from `src/hand.bin`. `src/hand.js` rigs the fingers and wrist using landmarks in `src/hand.json`. The mesh and landmarks are included in the offline build.

To regenerate the mesh after a shape change, run `python3 -m pip install -r tools/requirements.txt` inside a Python 3.13 virtual environment and then `python3 tools/sculpt_hand.py`. This step is optional. With the development server running, `node tests/hand.mjs` captures the hand from multiple angles. `node tests/preview.mjs` uses ffmpeg to record a silent preview of the entrance and swat. Open `/tests/pose.html` on the development server to orbit the scene. Run `node tests/reach.mjs` to check the sleeves and hands against the doorway.

Ending discoveries are saved in this browser when local storage is available. The title, pause, and ending screens track unique outcomes. Ending names stay hidden until discovered. Replay final choice keeps your recovered memories. Restart story returns to the blanket. Run `node tests/endings.mjs` for progress checks.

## License

The original source code is available under the [MIT License](LICENSE). The artwork, screenshots, audio and 3D assets are excluded from this license. Third-party libraries and fonts retain their own licenses.

## Site traffic

The public Vercel site uses Vercel Web Analytics for page views. A visit can contribute to device, browser, country and referring site totals. The game reports its home URL without query strings or fragments. It skips analytics on local copies and previews, for Do Not Track or Global Privacy Control, and when an external referrer would disclose a path or query. The analytics integration sends no names, photos, inputs, saves or gameplay events. Blocking it does not affect play.

Vercel builds supply the public analytics routes via `VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG`. A local build with no routing configuration leaves analytics inactive.

## Player feedback

Choose **Feedback** on the title or ending screen to send a private note to the creator. Select General, Bug or Idea, then write up to 1,200 characters. The form needs a connection to send. It keeps unsent text in memory until you reload or close the game. It sends the game, category, message and a random submission ID for retries. No display name or email is required.

The browser uses the shared feedback endpoint in `src/feedback.js`. When hosting your own version, replace that endpoint with your own before publishing.
