import type { DictionaryEntry } from "../types/exam";

export const SAMPLE_ARTICLE_TITLE = "Urban Biodiversity and Rewilding Corridors";
export const SAMPLE_ARTICLE_TEXT = `Across densely populated metropolises, municipal ecologists are rethinking how concrete landscapes coexist with native flora and wildlife. Historically, city parks were curated as manicured lawns with ornamental trees that offered minimal habitat value. Today, rewilding initiatives replace sterile turf with layered meadows, native shrubs, and interconnected pollinator corridors.

Although challenges remain ubiquitous—from fragmented land ownership to seasonal drought—pilot districts have demonstrated remarkable ecological resilience. When roadside verges are left unmown during spring, wildflower populations proliferate rapidly, supporting native bees and songbirds without obstructing pedestrian visibility.

Critics occasionally worry that untamed greenery appears neglected. Yet clear signage and timber borders transform public perception, signaling intentional stewardship rather than abandonment. Over time, these modest interventions mitigate urban flooding, cool overheated pavement, and foster everyday curiosity among residents.`;

export const SAMPLE_INITIAL_DICTIONARY_ENTRY: DictionaryEntry = {
  word: "resilience",
  partOfSpeech: "noun",
  cefrLevel: "C1",
  phonetic: "/rɪˈzɪliəns/",
  translationLanguage: "Uzbek",
  translation: "chidamlilik",
  definitions: [
    "The capacity of a system, community, or individual to recover quickly from difficulties or environmental stress.",
    "The physical property of a material to spring back into shape after bending or compression.",
  ],
  examples: [
    "Coastal wetlands provide natural resilience against seasonal storm surges.",
    "Her resilience during the six-month fellowship impressed the entire research team.",
  ],
  synonyms: ["adaptability", "hardiness", "elasticity", "fortitude"],
  illustration: {
    caption: "A young sapling bending in wind and springing upright with deep roots",
    backgroundColor: "#F1F5F9",
    shapes: [
      { kind: "rect", x: 0, y: 132, width: 320, height: 48, fill: "#CBD5E1" },
      {
        kind: "path",
        d: "M160 132 Q162 155 130 168 M160 132 Q158 158 188 168 M160 132 L160 172",
        stroke: "#475569",
        strokeWidth: 3,
        fill: "none",
      },
      {
        kind: "path",
        d: "M160 132 Q178 90 165 44",
        stroke: "#0F172A",
        strokeWidth: 5,
        fill: "none",
      },
      {
        kind: "path",
        d: "M55 64 Q105 56 145 64",
        stroke: "#64748B",
        strokeWidth: 2,
        fill: "none",
      },
      {
        kind: "path",
        d: "M40 84 Q95 76 135 84",
        stroke: "#94A3B8",
        strokeWidth: 2,
        fill: "none",
      },
      { kind: "circle", cx: 166, cy: 40, r: 16, fill: "#10B981" },
      { kind: "circle", cx: 184, cy: 56, r: 11, fill: "#059669" },
      { kind: "circle", cx: 148, cy: 58, r: 10, fill: "#34D399" },
    ],
  },
};

export const DICTIONARY_SOURCE_LANGUAGE = "English";
export const DICTIONARY_TARGET_LANGUAGE = "Uzbek";
export const DICTIONARY_TARGET_CODE = "uz";
export const DICTIONARY_LANGUAGE_PAIR_LABEL = "ENG → UZB";
