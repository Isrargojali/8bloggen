// scripts/setUserRole.js

/**
 * 8bloggen - Safe CLI Role Management & Admin Bootstrap Utility
 * 
 * Assigns platform roles (writer, moderator, admin) safely.
 * Default mode is ALWAYS DRY RUN.
 * 
 * Usage:
 *   node scripts/setUserRole.js --email=admin@8bloggen.com --role=admin
 *   node scripts/setUserRole.js --email=admin@8bloggen.com --role=admin --execute
 *   node scripts/setUserRole.js --email=admin@8bloggen.com --role=admin --execute --confirm-production
 */

const path = require("path");
const serverDir = path.join(__dirname, "../server");

try {
  require("dotenv").config({ path: path.join(serverDir, ".env") });
} catch {
  try {
    require(path.join(serverDir, "node_modules/dotenv")).config({ path: path.join(serverDir, ".env") });
  } catch {}
}

let mongoose;
try {
  mongoose = require("mongoose");
} catch {
  mongoose = require(path.join(serverDir, "node_modules/mongoose"));
}

const User = require("../server/models/User");

const ALLOWED_ROLES = ["writer", "moderator", "admin"];

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    email: null,
    role: null,
    execute: false,
    confirmProduction: false
  };

  for (const arg of args) {
    if (arg.startsWith("--email=")) {
      options.email = arg.split("=")[1].trim();
    } else if (arg.startsWith("--role=")) {
      options.role = arg.split("=")[1].trim().toLowerCase();
    } else if (arg === "--execute") {
      options.execute = true;
    } else if (arg === "--confirm-production") {
      options.confirmProduction = true;
    }
  }

  return options;
}

async function main() {
  const options = parseArgs();

  console.log("=================================================");
  console.log("8bloggen - Safe CLI Role Management & Admin Bootstrap");
  console.log(`Execution Mode: ${options.execute ? "EXECUTE (applying changes)" : "DRY RUN (read-only verification)"}`);
  console.log("=================================================");

  if (!options.email || !options.role) {
    console.error("ERROR: Missing required arguments.");
    console.error("Usage: node scripts/setUserRole.js --email=<user@example.com> --role=<writer|moderator|admin> [--execute] [--confirm-production]");
    process.exit(1);
  }

  if (!ALLOWED_ROLES.includes(options.role)) {
    console.error(`ERROR: Invalid role '${options.role}'. Allowed roles: ${ALLOWED_ROLES.join(", ")}`);
    process.exit(1);
  }

  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && options.execute && !options.confirmProduction) {
    console.error("ERROR: Safety Guardrail Triggered!");
    console.error("Executing role changes in production requires explicit '--confirm-production' flag.");
    process.exit(1);
  }

  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/8bloggen";
  console.log(`Connecting to MongoDB... (${mongoUri.replace(/\/\/.*@/, "//***:***@")})`);

  try {
    await mongoose.connect(mongoUri);
    console.log("Connected successfully.\n");

    const user = await User.findOne({ email: options.email.toLowerCase() });
    if (!user) {
      console.error(`ERROR: User with email '${options.email}' was not found in the database.`);
      console.error("Tip: To create a new admin or user account from scratch, use:");
      console.error(`  node scripts/bootstrapAdmin.js --email=${options.email} --password=<password> --name="Admin Name" --execute`);
      await mongoose.disconnect();
      process.exit(1);
    }

    const currentRole = user.role || (user.isAdmin ? "admin" : "writer");
    const currentIsAdmin = Boolean(user.isAdmin);
    const targetRole = options.role;
    const targetIsAdmin = targetRole === "admin";

    console.log("Target User Found:");
    console.log(`  ID:           ${user._id}`);
    console.log(`  Name:         ${user.name}`);
    console.log(`  Email:        ${user.email}`);
    console.log(`  Current Role: ${currentRole} (isAdmin: ${currentIsAdmin})`);
    console.log(`  Trust Tier:   ${user.trustTier || "untrusted"}`);
    console.log(`  Blocked:      ${Boolean(user.isBlocked)}`);
    console.log("-------------------------------------------------");
    console.log("Proposed Changes:");
    console.log(`  Role:    ${currentRole} -> ${targetRole}`);
    console.log(`  isAdmin: ${currentIsAdmin} -> ${targetIsAdmin}`);
    console.log("-------------------------------------------------");

    if (!options.execute) {
      console.log("\n[DRY RUN COMPLETE] No modifications were written to the database.");
      console.log("To apply this role assignment, rerun with '--execute':");
      console.log(`  node scripts/setUserRole.js --email=${options.email} --role=${targetRole} --execute${isProduction ? " --confirm-production" : ""}`);
      await mongoose.disconnect();
      process.exit(0);
    }

    // Apply updates
    user.role = targetRole;
    user.isAdmin = targetIsAdmin;
    await user.save();

    console.log("\n[SUCCESS] User role updated successfully in database!");
    console.log(`  User:  ${user.email}`);
    console.log(`  Role:  ${user.role}`);
    console.log(`  Admin: ${user.isAdmin}`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("FATAL ERROR:", err.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
