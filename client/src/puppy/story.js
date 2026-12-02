// The words of the puppy's 36 chapters (docs/learning/PUPPY-STORY.md): a title and one
// short line for each of the three pictures, read aloud by the narrator. {{name}} is the
// puppy's name (or "Your puppy"); it always starts a sentence. The pictures carry no
// words, so these lines are all a chapter needs per language. English is the default;
// translations go in public/locales/<lang>/translation.json under puppy.ch.<id>.
export const WORLDS = ["english", "maths", "science"];
export const AREAS = ["listen", "read", "write", "speak"];

export const CHAPTERS = {
  "english-listen-1": ["The bell and the drum", "{{name}} hears a little bell on one side and a drum on the other.", "{{name}} listens: ding, ding... boom, boom! They sound different.", "{{name}} rings the bell while Bunny plays the drum. What a happy noise!"],
  "english-listen-2": ["Bells that sound the same", "Four bells hang in the castle garden, all different colours.", "{{name}} listens very carefully. Two of the bells sound just the same!", "{{name}} finds the two matching bells. They glow the same soft blue."],
  "english-listen-3": ["The sound trail", "A tiny meow comes from somewhere in the forest.", "{{name}} follows the sound, step by step, along the path.", "{{name}} finds a little grey kitten in the flowers. Hello, friend!"],
  "english-read-1": ["Picture signs", "The path splits in two. A signpost shows a castle and a river.", "{{name}} looks at the castle picture and thinks hard.", "{{name}} follows the sign, and there is the castle!"],
  "english-read-2": ["The glowing storybook", "Wise Owl opens a huge storybook in the castle library.", "{{name}} and Owl look at the pictures together. The book begins to glow.", "{{name}} turns the page. The story goes on!"],
  "english-read-3": ["The treasure map", "{{name}} unrolls a map drawn with pictures: a tree, a bridge and a red flag.", "{{name}} crosses the bridge, checking the map at every step.", "{{name}} digs by the rock with the red flag and finds the treasure!"],
  "english-write-1": ["Lines in the sand", "The sand by the river is smooth and flat.", "{{name}} draws long lines and wavy lines with a paw.", "{{name}} made a beautiful pattern of lines and swirls."],
  "english-write-2": ["Tracing shapes", "A sheet of paper shows a dotted circle, a heart and a star.", "{{name}} traces the heart slowly, following the dots.", "{{name}} traced all three shapes, neat and careful!"],
  "english-write-3": ["A card for a friend", "{{name}} wants to make a card for a friend.", "{{name}} draws a sun, a heart and two friends together.", "{{name}} gives the card to Duck. Duck is so happy!"],
  "english-speak-1": ["Hello, guard frog", "Frog guards the castle gate.", "{{name}} says hello, nice and clearly.", "Frog smiles and opens the gate. In you come!"],
  "english-speak-2": ["The tricky-word parrot", "Parrot shows {{name}} a tricky sound.", "{{name}} tries it slowly, one sound at a time.", "{{name}} and Parrot say it together, faster and faster!"],
  "english-speak-3": ["Story time at the castle", "The forest animals sit on cushions, waiting for a story.", "{{name}} tells them a story with a clear, happy voice.", "Everyone claps, and {{name}} takes a little bow."],
  "maths-listen-1": ["Counting beeps", "A little robot beeps at {{name}} on a purple planet.", "{{name}} listens and counts the beeps: one, two, three.", "Three beeps! The robot spins with joy."],
  "maths-listen-2": ["Star rhythm", "The stars light up in a pattern: long, short, short.", "{{name}} listens and nods along to the rhythm.", "{{name}} taps the same pattern, and the stones light up!"],
  "maths-listen-3": ["The number song", "A row of little planets floats across space like stepping stones.", "{{name}} hops from planet to planet, counting with the song.", "{{name}} lands on the biggest planet. Sparkles everywhere!"],
  "maths-read-1": ["Dots in the stars", "Groups of star dots float in space: two, three and five.", "{{name}} looks closely through a little telescope.", "{{name}} spots the group of five straight away!"],
  "maths-read-2": ["Biggest to smallest", "Five planets of different sizes are all in a jumble.", "{{name}} nudges them gently into a line.", "Biggest to smallest. The planets glow in a perfect row!"],
  "maths-read-3": ["The star map home", "The star map shows shapes: a triangle, a circle and a square.", "{{name}} flies past the triangle planet, checking the map.", "{{name}} lands on the cosy home planet. Home again!"],
  "maths-write-1": ["Comet shapes", "{{name}} floats in a space bubble with a glowing pencil.", "{{name}} draws a big circle in the sky with a comet trail.", "A circle, a triangle and a square shine in the sky!"],
  "maths-write-2": ["Pattern blocks", "The blocks go red, blue, red, blue... and then a gap.", "{{name}} picks up a block and thinks: which one comes next?", "Red! The whole pattern lights up."],
  "maths-write-3": ["Sharing space snacks", "There are six star snacks and three friends.", "{{name}} gives two snacks to each friend, one by one.", "Everyone has two. Fair and square!"],
  "maths-speak-1": ["Counting with Zib", "Zib the alien has a pile of moon rocks.", "{{name}} counts them out loud, pointing at each one.", "Three moon rocks in a row. Zib claps!"],
  "maths-speak-2": ["Countdown", "{{name}} sits in the rocket, ready to go.", "{{name}} counts down out loud as the lights go off one by one.", "Lift off! The rocket flies up into space."],
  "maths-speak-3": ["Explaining the puzzle", "Two alien friends are stuck on a shape puzzle.", "{{name}} explains which piece fits, pointing at the gap.", "The puzzle is done! Everyone cheers together."],
  "science-listen-1": ["Rain on the leaves", "Rain falls on the garden. {{name}} sits under a big leaf.", "{{name}} listens: tap on the leaves, plop in the pond.", "The rain stops, and a rainbow appears!"],
  "science-listen-2": ["Heartbeat", "{{name}} listens to Bear's heart with a stethoscope.", "{{name}} and Bear jump and play in the garden.", "{{name}} listens again. Bear's heart is beating faster now!"],
  "science-listen-3": ["Night sounds", "It is night in the garden. {{name}} sits by a little lantern.", "{{name}} listens: an owl hoots and the crickets chirp.", "{{name}} and Owl look up at the stars together."],
  "science-read-1": ["How a seed grows", "A picture chart shows a seed, a sprout, a plant and a flower.", "{{name}} waters the little sprout and checks the chart.", "The flower has bloomed, just like the last picture!"],
  "science-read-2": ["What will the weather be?", "The weather board shows sun, cloud and rain for tomorrow.", "{{name}} sees the rain picture and picks up a raincoat.", "{{name}} splashes through the rain, nice and dry!"],
  "science-read-3": ["Bugs up close", "A ladybird, a snail and a bee are on the leaves.", "{{name}} looks closely through a magnifying glass. Spots!", "The ladybird waves and flies away."],
  "science-write-1": ["The growing notebook", "{{name}} has a notebook and a little plant.", "{{name}} draws the plant just as it looks today.", "Page by page, the drawings show the plant getting taller!"],
  "science-write-2": ["Weather stickers", "The weather calendar has an empty square for today.", "{{name}} looks out of the window: it is sunny!", "{{name}} sticks a sun sticker in today's square."],
  "science-write-3": ["Float or sink?", "A tub of water, a cork, a stone, a leaf and a toy boat.", "{{name}} drops in the stone. It sinks! The cork floats.", "{{name}} remembers which ones float and which ones sink."],
  "science-speak-1": ["Why does ice float?", "Mouse and Rabbit are puzzled: the ice cube is floating!", "{{name}} explains what it found out about ice.", "Mouse and Rabbit understand now. Well explained!"],
  "science-speak-2": ["The cloud friend", "A friendly cloud floats over the garden pond.", "{{name}} explains: the sun warms the pond, and water rises up to the cloud.", "Then the cloud rains back into the pond. Round and round it goes!"],
  "science-speak-3": ["The science fair", "{{name}} made a volcano model for the science fair.", "{{name}} explains how it works as the foam bubbles out.", "Everyone claps, and {{name}} wins a shiny ribbon!"],
};

/** Words for one chapter in the reader's language: { title, lines: [3] }. */
export function chapterWords(t, id, name) {
  const [title, ...lines] = CHAPTERS[id] || ["", "", "", ""];
  const who = name || t("puppy.yourPuppy", "Your puppy");
  return {
    title: t(`puppy.ch.${id}.title`, title),
    lines: lines.map((l, i) => t(`puppy.ch.${id}.l${i + 1}`, { defaultValue: l, name: who })),
  };
}
