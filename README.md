# typewriter-artist

**English** | [ไทย](README.th.md)

**[Try it in your browser](https://sirawitphaopha.github.io/typewriter-artist/)**: drop in a photo and watch a 3D typewriter type it. Your photo stays on your computer.

Made by **Sirawit Phaopha** | Version 0.2.10

Give it one picture. It redraws that picture using nothing but typewriter characters, then a 3D typewriter types the whole thing in front of you, one strike at a time. There is no line-by-line ASCII grid here: each letter goes exactly where the picture needs it, upright, all the same size, and dark areas are built the way a typist builds them, by striking over the same spot again.

<p align="center">
  <img src="images/lighthouse.jpg" width="900" alt="A lighthouse, the same lighthouse typed in English letters, and again in Thai letters"><br>
  <em>Left: the picture that went in. Middle: typed with the English keyboard. Right: typed with the Thai one.</em>
</p>

<p align="center">
  <img src="images/letters.jpg" width="900" alt="Close-up of the lighthouse roof, in English letters and in Thai letters"><br>
  <em>The roof, up close. Every mark is a character you can find on a typewriter.</em>
</p>

The lighthouse was drawn in code for this project, so no one else's picture is used on this page.

## What it does

![The app: settings on the left, the typewriter halfway through the lighthouse on the right](images/app.png)

- **English, Thai, or both.** 94 English characters, 83 Thai ones from the Kedmanee keyboard, or a mix. Switch off any you do not want
- **15 Thai typewriter faces**, from thin office type to a ribbon running dry, each shown as it will really be typed
- **You choose how close it gets**, from a loose sketch to the best match it can reach
- **Fix the photo first.** Crop it, then develop it the way you would in a photo editor: whites and blacks, a tone curve, eight color sliders, texture, clarity, dehaze, vignette, or a brush for a single spot. New pictures start soft like a black-and-white photo, and the crisp line-art look is one click away
- **Any paper.** A5, A4, A3, square, the shape of your photo, or your own size, with seven letter sizes or your own
- **Four inks.** Typewriter ribbon, laser toner, pen, or flat digital
- **A typewriter that works like one.** 2,730 parts modeled in Blender, with the typebars, carriage, ribbon and gears moving, and the sound to go with them
- **21 color themes**, with the typewriter color picked separately, and buttons that sound like a mechanical keyboard
- **Type on it yourself.** Press a key on your keyboard and the machine types it. Or work it with the mouse: left click a key for the lower character, right click for the upper one, pull the return lever, turn the knobs, slide the carriage. *How to use* in the app shows every part
- **Export** as PNG, JPEG, WebP, SVG or HTML, up to 100 million pixels
- **Close the page and come back later.** Your work is still there
- **One button clears everything** so you can start on a new photo, and one more brings it back
- The whole site is in English and Thai

### Type it yourself, on a real machine

Press *Typing sheet* on any picture. If it uses letters or positions a real typewriter cannot manage, the app draws a version that can be typed and shows the two side by side, zooming together, so you see how much detail you give up before you choose. You then get a typing sheet that tells you what to type on every line, where to backspace, and which keys to hit lightly. Tick the lines off on screen, or print the sheet on A4.

![The typing sheet, listing what to type on each line](images/sheet.png)

The lighthouse at this size takes 14,306 strikes, about eight and a half hours. It has not been tried on a real machine yet. If you type one, please send a photo.

## How it works

1. The photo becomes gray. Colors that differ but are equally bright get different grays, so shapes do not melt together
2. The program tries characters at many positions and keeps the one that brings the page closest to the photo, with the strike force that fits best. Then it does that again, thousands of times
3. It scores the page against the photo with SSIM, a measure of how alike two pictures are in structure, and stops at the level you picked
4. The strikes are put in an order a typist could follow, and the typewriter plays them back

The drawing part is written in Rust and runs in your browser as WebAssembly. There is no server and no AI model. The same photo, settings and seed always give the same picture.

For the long version, with moving pictures, press *How it works* in the app.

## Built with

| Technology | Version | Used for | License |
| --- | --- | --- | --- |
| [Rust](https://www.rust-lang.org) | 1.100.1 | The artist: chooses every letter, spot and strike force | [MIT or Apache 2.0](https://github.com/rust-lang/rust) |
| [WebAssembly](https://webassembly.org) | SIMD | Runs the Rust code in the browser | - |
| [wasm-bindgen](https://github.com/wasm-bindgen/wasm-bindgen) | 0.2.130 | Connects Rust to the page | [MIT or Apache 2.0](https://github.com/wasm-bindgen/wasm-bindgen) |
| [ttf-parser](https://github.com/harfbuzz/ttf-parser) | 0.25.1 | Reads letter outlines from the fonts | [MIT or Apache 2.0](https://github.com/harfbuzz/ttf-parser) |
| [TypeScript](https://www.typescriptlang.org) | 7.1.2 | The language of the site | [Apache 2.0](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt) |
| [React](https://react.dev) | 19.3.1 | The screens | [MIT](https://github.com/facebook/react/blob/main/LICENSE) |
| [Tailwind CSS](https://tailwindcss.com) | 4.3.5 | Styling | [MIT](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) |
| [Vite](https://vite.dev) | 8.4.6 | Builds the site | [MIT](https://github.com/vitejs/vite/blob/main/LICENSE) |
| [three.js](https://threejs.org) | 0.188.0 | The 3D scene, on WebGL | [MIT](https://github.com/mrdoob/three.js/blob/dev/LICENSE) |
| [Draco](https://github.com/google/draco) | ships with three.js 0.188.0 | Unpacks the typewriter model | [Apache 2.0](https://github.com/google/draco/blob/main/LICENSE) |
| [Blender](https://www.blender.org) | 5.3.1 | Builds the typewriter model from Python scripts | [GPL](https://www.blender.org/about/license/) |
| [Web Audio](https://developer.mozilla.org/docs/Web/API/Web_Audio_API) | - | Plays the sounds, all made in code, no recordings | - |
| [Web Workers](https://developer.mozilla.org/docs/Web/API/Web_Workers_API) | - | Draw and make ink away from the page, so it stays smooth | - |
| [GitHub Actions](https://docs.github.com/actions) | - | Tests, builds and publishes to GitHub Pages | - |
| [YAMNet](https://github.com/tensorflow/models/tree/master/research/audioset/yamnet) | - | Listens to the sounds while testing. Not part of the site | [Apache 2.0](https://github.com/tensorflow/models/blob/master/LICENSE) |

## Run it on your computer

You need [Node.js](https://nodejs.org), [Rust](https://rustup.rs) and `wasm-bindgen` 0.2.130.

```text
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130
npm install
npm run wasm
npm run dev
```

Then open http://localhost:3920

## Where the code is

```text
typewriter-artist/
├── engine/                # the artist, in Rust
│   ├── src/
│   │   ├── photo.rs       # photo to gray, light and shadow
│   │   ├── artist.rs      # chooses each letter, spot and strike force
│   │   ├── paper.rs       # what the page still needs, and how much a strike helps
│   │   ├── grid.rs        # positions a real typewriter can reach
│   │   ├── like.rs        # how close the page is to the photo
│   │   ├── plan.rs        # puts the strikes in typing order
│   │   ├── export.rs      # SVG and HTML files
│   │   └── tests.rs       # tests
│   └── examples/          # small programs for trying the engine
├── src/                   # the site, React and TypeScript
│   ├── App.tsx            # the main page
│   ├── ui/                # panels, crop, colors, export, typing sheet
│   ├── lib/               # paper, ink, letters, saved work, both languages
│   ├── engine/            # runs the engine off the main thread
│   ├── scene/             # the 3D typewriter, camera, light and sound
│   ├── explain/ slides/   # the pages that explain how it works
│   ├── check/             # on-screen checks that run in the browser
│   ├── fonts/             # the fonts and their licenses
│   └── vendor/platen/     # sounds from Platen
├── blender/               # scripts that build the typewriter model
├── ear/                   # checks that each sound is recognized
├── scripts/               # compile to WebAssembly, watch file sizes
├── images/                # pictures on this page
├── docs/                  # working notes, in Thai
└── .github/workflows/     # tests, builds and publishes the site
```

A file-by-file map, and how to run the checks, is in the [Thai README](README.th.md#โค้ดอยู่ตรงไหน). Comments in the code are in Thai. Why things are the way they are is written down in the [project page](docs/wiki/วาดภาพด้วยพิมพ์ดีด.md), also in Thai.

## Credits

This would not exist without other people's work.

### Code from someone else

The engine that makes the typewriter sounds comes from [Platen](https://github.com/winchxyz/platen) by winch, under the [MIT license](src/vendor/platen/LICENSE.txt). It lives in `src/vendor/platen/`. The key strike, fireplace and clock were written again here.

### Ideas from other people

Before building this, 23 similar projects were read one by one. No code was taken from the ones below, except Platen's sounds above.

**Ideas that are in the app now**

| Project | By | Written in | The idea |
| --- | --- | --- | --- |
| [Platen](https://github.com/winchxyz/platen) | winch | JavaScript, three.js | How the typing sheet reads, ticking off lines, the estimate of hours, typing along with your keyboard, and ink that wears like a real ribbon |
| [typewriter-art](https://github.com/juleskuehn/typewriter-art) | Jules Kuehn | Python, NumPy, Numba, OpenCV | Scoring likeness with SSIM, strike force that follows the picture, keeping one letter from taking over, and gray that keeps colors apart. Also typed a picture on a real Smith-Corona |
| [kword](https://github.com/juleskuehn/kword) | Jules Kuehn | CoffeeScript, DocPad | Choosing how colors turn gray, and choosing which letters to use |
| [primitive](https://github.com/fogleman/primitive) | Michael Fogleman | Go | Working out the best shade directly instead of trying them one by one |
| [Typo_graphics](https://github.com/RichysHub/Typo_graphics) | RichysHub | Python, NumPy, SciPy, scikit-image | Turning a picture into instructions for a real typewriter |
| [Artype-Generator](https://github.com/dtech982/Artype-Generator) | dtech982 | JavaScript | Choosing which letters to use |
| [ASCII_art_generator](https://github.com/jwolle1/ASCII_art_generator) | jwolle1 | Python, NumPy, OpenCV | Choosing which letters to use |

**Studied and learned from**

| Project | By | Written in | What it does well |
| --- | --- | --- | --- |
| [purrmitive](https://github.com/chux0519/purr) | chux0519 | Rust | primitive written again in Rust, faster by not copying the picture before each comparison |
| [PyteArt](https://github.com/vsego/PyteArt) | vsego, after a BASIC program by Nick Higham | Python, Pillow | Stacking up to three letters to reach every shade of gray |
| [typewriter-ascii-art](https://github.com/ericwu17/typewriter-ascii-art) | ericwu17 | Rust | Folding repeated letters into a count, so they are easy to type |
| [TypewriterArt](https://github.com/SatyakiMandal/TypewriterArt) | SatyakiMandal | HTML, JavaScript | A photo to letters on a single page |
| [MR. SK Typewriter Arts](https://github.com/shailuk2023-create/mrskart.github) | shailuk2023-create | HTML, JavaScript | Separate presets for portraits, close faces and scenery |
| [Octoberline 211](https://github.com/alimabsoute/meridian-no-88-typewriter) | alimabsoute | JavaScript, three.js, Vite | A 3D typewriter with a detailed mechanism that answers the real keyboard |
| [Dear,](https://github.com/3190327451-byte/dear-quiet-typewriter) | 3190327451-byte | JavaScript, three.js, Vite | A quiet 3D typewriter for letters, with an envelope and stamps at the end |
| [Chafa](https://github.com/hpjansson/chafa) | Hans Petter Jansson | C | Shrinking each letter to 64 dots to compare shapes fast |
| [AAC](https://github.com/arduinocc04/AAC) | arduinocc04 | C++, Eigen | Letters that follow the lines of a drawing |
| [ascii-art](https://github.com/MacLeek/ascii-art) | MacLeek | Python, Cython, NumPy | The same line-following method, from a 2010 paper |
| [ascii-typographer](https://docs.rs/crate/ascii-typographer) | user-simon | Rust | Finding by itself how strong an edge must be to count as a line |
| [artem](https://github.com/FineFindus/artem) | FineFindus | Rust | An outline mode |
| [RASCII](https://github.com/UTFeight/RASCII) | UTFeight | Rust | Letter sets beyond English, such as Chinese and Russian |
| [picharsso](https://github.com/kelvindecosta/picharsso) | kelvindecosta | Python, NumPy | Pictures in braille |
| [texterize](https://github.com/cooperbarth/texterize) | cooperbarth | Python, NumPy, Pillow | Real text laid out as a picture, letter by letter in color |
| [lettercrap](https://github.com/lettercrap/lettercrap) | lettercrap | TypeScript | A logo whose letters keep changing |

### Fonts and icons

| Name | Version | By | Where | License |
| --- | --- | --- | --- | --- |
| [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) | 3.018 | Alan Dague-Greene, Quote-Unquote Apps | The English letters | [OFL 1.1](src/fonts/CourierPrime-LICENSE.txt) |
| [Tlwg Typist, Typo, Typewriter, Mono](https://github.com/tlwg/fonts-tlwg) | 0.7.4 | Theppitak Karoonboonyanan, Poonlap Veerathanabutr, TLWG | The Thai letters, regular and bold | [GPL 2 or later, with a font exception](src/fonts/thai/TLWG-LICENSE.txt) |
| [PS Pimpdeed, II, II Medium, III](https://www.f0nt.com/release/ps-pimpdeed-family/) | | Touchie (Pongsathorn Sraouthai) | The Thai letters | [f0nt.com license](https://www.f0nt.com/about/license/) |
| [PS Pimpdeed II New](https://www.f0nt.com/release/ps_pimpdeed-ii-new/) | | Touchie (Pongsathorn Sraouthai) | The Thai letters | [LGPL 2.1](src/fonts/thai/LGPL-2.1.txt) |
| [SOV MuekMod](https://www.f0nt.com/release/sov-muekmod/) | | uvSOV (Worawut Thanawatanawanich) | The Thai letters, regular and bold | [OFL 1.1](src/fonts/thai/MUEKMOD-LICENSE.txt) |
| [TH Sarabun New](https://www.f0nt.com/release/th-sarabun-new/) | 1.35 | Suppakit Chalermlarp, SIPA | The printed typing sheet | [GPL 2 or later, with a font exception](src/fonts/THSarabunNew-LICENSE.txt) |
| [Sarabun](https://github.com/cadsondemak/Sarabun) | Fontsource 6.0.0 | Cadson Demak | Text on the site | [OFL 1.1](https://openfontlicense.org) |
| [Lucide](https://lucide.dev) | 1.96.0 | Lucide | Icons | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE) |

Typewriter recordings from [Wikimedia Commons](https://commons.wikimedia.org) were used to test the sounds. They are not part of the site.

## Contact

Questions, bug reports and ideas are welcome: open an issue on [GitHub](https://github.com/sirawitphaopha/typewriter-artist/issues), or write to Sirawit Phaopha at

- siravitphoapha9928@gmail.com
- siravitphoapha9928@hotmail.com

## License

The code of this project is licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or [MIT license](LICENSE-MIT), at your option. The parts listed under Credits and Built with keep their own licenses, including the GPL and LGPL fonts, which are separate files in `src/fonts/`.
