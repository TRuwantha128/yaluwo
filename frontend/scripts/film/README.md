# The film on the home page

`film.html` draws one flight around the Earth (44 seconds, 8 stops) with three.js. `render.py` saves it picture by picture as a video.

1. In an empty folder: `npm i three three-globe`. Copy these two files there, with `three/build/three.module.js`, `three/build/three.core.js` and, from `three-globe/example/img/`, `earth-blue-marble.jpg`, `earth-night.jpg`, `earth-topology.png`, `earth-water.png` and `night-sky.png`. The Earth pictures are from NASA (Blue Marble and city lights).
2. Computers: `python3 render.py "w=1600&h=900" wide.mp4 0 1320`. Phones: `python3 render.py "w=720&h=1180&x=.5&y=.66&z=.66" tall.mp4 0 1320`. `x` and `y` say where the stop stands in the picture.
3. Make the files small with ffmpeg and save them as `public/media/film/world-wide.mp4` and `world-tall.mp4`, with the first picture of each as `.webp`.

The stops and the time between them are in `S` and `SEG`. Keep them the same as `STOPS` and `SECONDS` in `src/components/home/WorldFilm.jsx`.
