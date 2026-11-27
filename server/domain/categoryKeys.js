// server/domain/categoryKeys.js

const CONTROLLED_CATEGORIES = [
  {
    key: "history",
    name: "History & Timeline",
    slug: "history-timeline",
    description: "Historical events, dynasties, treaties, archeological records, and historical figures of Gilgit-Baltistan.",
    displayOrder: 1,
    seo: {
      metaTitle: "History & Timeline of Gilgit-Baltistan | 8bloggen Reference",
      metaDescription: "Chronological documentation and verified historical records of Gilgit-Baltistan from antiquity to modern times."
    }
  },
  {
    key: "places",
    name: "Places",
    slug: "places",
    description: "Valleys, districts, peaks, glaciers, lakes, passes, and geographical territories of Gilgit-Baltistan.",
    displayOrder: 2,
    seo: {
      metaTitle: "Places & Geography of Gilgit-Baltistan | 8bloggen Reference",
      metaDescription: "Comprehensive geographical encyclopedia of valleys, mountains, glaciers, and settlements in Gilgit-Baltistan."
    }
  },
  {
    key: "culture",
    name: "Culture & Traditions",
    slug: "culture-traditions",
    description: "Festivals, folklore, traditional music, dances, crafts, architecture, and rituals across all regions.",
    displayOrder: 3,
    seo: {
      metaTitle: "Culture & Traditions of Gilgit-Baltistan | 8bloggen Reference",
      metaDescription: "Documenting the indigenous customs, festivals, crafts, music, and architecture of Gilgit-Baltistan."
    }
  },
  {
    key: "languages",
    name: "Languages",
    slug: "languages",
    description: "Shina, Balti, Burushaski, Wakhi, Khowar, Domaki, and regional linguistic preservation.",
    displayOrder: 4,
    seo: {
      metaTitle: "Languages of Gilgit-Baltistan | 8bloggen Reference",
      metaDescription: "Linguistic records, dialects, vocabularies, and oral traditions of the diverse languages spoken in Gilgit-Baltistan."
    }
  },
  {
    key: "food",
    name: "Food & Cuisine",
    slug: "food-cuisine",
    description: "Indigenous agricultural staples, traditional recipes, wild edibles, and culinary traditions.",
    displayOrder: 5,
    seo: {
      metaTitle: "Traditional Food & Cuisine of Gilgit-Baltistan | 8bloggen Reference",
      metaDescription: "Authentic culinary heritage, recipes, and indigenous gastronomy of Gilgit-Baltistan."
    }
  },
  {
    key: "people-data",
    name: "People & Data",
    slug: "people-data",
    description: "Demographics, census records, prominent figures, institutions, and socioeconomic data.",
    displayOrder: 6,
    seo: {
      metaTitle: "People, Demographics & Data of Gilgit-Baltistan | 8bloggen Reference",
      metaDescription: "Biographies, institutional archives, demographic statistics, and socioeconomic data for Gilgit-Baltistan."
    }
  }
];

const CONTROLLED_CATEGORY_KEYS = Object.freeze(
  CONTROLLED_CATEGORIES.map((c) => c.key)
);

const isControlledCategoryKey = (key) => CONTROLLED_CATEGORY_KEYS.includes(key);

module.exports = {
  CONTROLLED_CATEGORIES,
  CONTROLLED_CATEGORY_KEYS,
  isControlledCategoryKey
};
