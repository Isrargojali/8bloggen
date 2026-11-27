// client/src/constants/taxonomy.js

/**
 * The Six Controlled Reference Categories for Gilgit-Baltistan.
 * Strictly preserved order, names, slugs, and editorial descriptions.
 * Do not invent, rename, reorder or add top-level categories.
 */
export const CONTROLLED_TAXONOMY = [
  {
    num: "01",
    name: "History & Timeline",
    slug: "history-timeline",
    key: "history",
    description: "Eras, rulers, events and the chronology of the region."
  },
  {
    num: "02",
    name: "Places",
    slug: "places",
    key: "places",
    description: "Valleys, settlements, passes, rivers and landmarks."
  },
  {
    num: "03",
    name: "Culture & Traditions",
    slug: "culture-traditions",
    key: "culture",
    description: "Festivals, music, crafts, customs and belief."
  },
  {
    num: "04",
    name: "Languages",
    slug: "languages",
    key: "languages",
    description: "Shina, Balti, Burushaski, Wakhi, Khowar and more."
  },
  {
    num: "05",
    name: "Food & Cuisine",
    slug: "food-cuisine",
    key: "food",
    description: "Regional dishes, ingredients and food heritage."
  },
  {
    num: "06",
    name: "People & Data",
    slug: "people-data",
    key: "people-data",
    description: "Communities, notable figures and demographic records."
  }
];

export const CATEGORY_SLUGS = CONTROLLED_TAXONOMY.map((c) => c.slug);
