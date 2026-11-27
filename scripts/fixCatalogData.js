// scripts/fixCatalogData.js
require("dns").setServers(["8.8.8.8", "1.1.1.1"]);
const mongoose = require("mongoose");
require("dotenv").config({ path: "server/.env" });

async function fixData() {
  try {
    console.log("Connecting to DB...");
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    console.log("Connected to DB successfully.");

    // 1. Remove duplicate second entry: 'shandur-polo-festival-2026-27-14-days'
    const delArt = await mongoose.connection.db
      .collection("articles")
      .deleteOne({ slug: "shandur-polo-festival-2026-27-14-days" });
    const delRev = await mongoose.connection.db
      .collection("articlerevisions")
      .deleteMany({ articleId: new mongoose.Types.ObjectId("6acf815bfcd5c10871a268dd") });
    console.log(`Deleted duplicate article (${delArt.deletedCount}) and revisions (${delRev.deletedCount})`);

    // 2. Update remaining entry's revision
    const revId = new mongoose.Types.ObjectId("6ace4824fc7911986807080f");
    const existingRev = await mongoose.connection.db
      .collection("articlerevisions")
      .findOne({ _id: revId });

    if (existingRev) {
      let updatedHTML = (existingRev.contentHTML || "")
        .replace(/northern areas of Pakistan/gi, "Gilgit-Baltistan")
        .replace(/northern Pakistan/gi, "Gilgit-Baltistan");

      const editorialSummary =
        "The Shandur Polo Festival is an annual high-altitude tournament held at Shandur Pass \u2014 at 3,700 metres, the highest polo ground in the world. A centuries-old rivalry between the teams of Chitral and Gilgit plays out each July before thousands of spectators.";

      const updateResult = await mongoose.connection.db
        .collection("articlerevisions")
        .updateOne(
          { _id: revId },
          {
            $set: {
              title: "Shandur Polo Festival",
              summary: editorialSummary,
              contentHTML: updatedHTML
            }
          }
        );
      console.log("Updated primary article revision:", updateResult.modifiedCount);
    }

    // 3. Verify counts
    const totalPublished = await mongoose.connection.db
      .collection("articles")
      .countDocuments({ status: "PUBLISHED" });
    console.log("Total published articles now:", totalPublished);

    const cultureCat = await mongoose.connection.db
      .collection("categories")
      .findOne({ slug: "culture-traditions" });

    if (cultureCat) {
      const cultureCount = await mongoose.connection.db
        .collection("articles")
        .countDocuments({ categoryId: cultureCat._id, status: "PUBLISHED" });
      console.log("Culture & Traditions published count:", cultureCount);
    }

    await mongoose.disconnect();
    console.log("Database update completed.");
  } catch (err) {
    console.error("Database update error:", err);
    process.exit(1);
  }
}

fixData();
