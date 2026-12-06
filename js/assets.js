// =====================================================================
// ASSETS – loads all image files BEFORE the game starts.
//
// Loading an image takes a moment. If we tried to draw it right away,
// it would still be empty. So we load everything first, wait until all
// files are ready, and only then start the game loop (see main.js → boot).
//
// A "Promise" is JavaScript's way of saying "I'll tell you when I'm done".
// Promise.all waits until ALL of them are done.
// =====================================================================

const Assets = {
  images: {},

  // Every image the game uses: a short name → the file path.
  // New sprite? Add one line here, then use Assets.get('name').
  list: {
    chloe: 'assets/chloe_strip.png', // all of Chloé's animation frames in one row
    pigeon: 'assets/pigeon_strip.png', // walk, fly, dazed (32×32 each)
    bgFar: 'assets/layer_far.png',   // far skyline (parallax)
    bgMid: 'assets/layer_mid.png',   // mid rooftops (parallax)
  },

  load() {
    const jobs = Object.entries(this.list).map(([name, src]) =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images[name] = img;
          resolve();
        };
        // If a file is missing, don't crash – log it and carry on.
        // The game has fallbacks (grey box Chloé, drawn skyline).
        img.onerror = () => {
          console.warn('Could not load image:', src);
          resolve();
        };
        img.src = src; // this line starts the download
      })
    );
    return Promise.all(jobs);
  },

  // Returns the image, or null if it didn't load.
  get(name) {
    return this.images[name] || null;
  },
};
