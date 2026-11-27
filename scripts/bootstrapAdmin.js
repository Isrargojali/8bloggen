// scripts/bootstrapAdmin.js

/**
 * 8bloggen - Safe Administrator Bootstrap & Provisioning Utility
 * 
 * Safely creates or promotes a Platform Administrator account directly in the database.
 * Essential for initial setup or disaster recovery when no admin account exists yet.
 * 
 * Default mode is ALWAYS DRY RUN for safety.
 * 
 * Usage:
 *   # Dry run (verify what would happen)
 *   node scripts/bootstrapAdmin.js --email=admin@8bloggen.com --password=YourPassword123! --name="Platform Admin"
 * 
 *   # Execute creation / promotion
 *   node scripts/bootstrapAdmin.js --email=admin@8bloggen.com --password=YourPassword123! --name="Platform Admin" --execute
 * 
 *   # In production:
 *   node scripts/bootstrapAdmin.js --email=admin@8bloggen.com --password=YourPassword123! --execute --confirm-production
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

let bcrypt;
try {
  bcrypt = require("bcryptjs");
} catch {
  bcrypt = require(path.join(serverDir, "node_modules/bcryptjs"));
}

const User = require("../server/models/User");

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    email: null,
    password: null,
    name: null,
    role: "admin",
    execute: false,
    confirmProduction: false
  };

  for (const arg of args) {
    if (arg.startsWith("--email=")) {
      options.email = arg.split("=")[1].trim();
    } else if (arg.startsWith("--password=")) {
      options.password = arg.split("=")[1].trim();
    } else if (arg.startsWith("--name=")) {
      options.name = arg.split("=")[1].trim();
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
  console.log("8bloggen - Administrator Bootstrap & Provisioning");
  console.log(`Execution Mode: ${options.execute ? "EXECUTE (applying changes to database)" : "DRY RUN (read-only verification)"}`);
  console.log("=================================================");

  if (!options.email) {
    console.error("ERROR: Missing required '--email' argument.");
    console.error("Usage: node scripts/bootstrapAdmin.js --email=<email> [--password=<pass>] [--name=<name>] [--execute] [--confirm-production]");
    process.exit(1);
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(options.email)) {
    console.error(`ERROR: '${options.email}' is not a valid email address.`);
    process.exit(1);
  }

  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && options.execute && !options.confirmProduction) {
    console.error("ERROR: Safety Guardrail Triggered!");
    console.error("Executing admin provisioning in production requires explicit '--confirm-production' flag.");
    process.exit(1);
  }

  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/8bloggen";
  console.log(`Connecting to MongoDB... (${mongoUri.replace(/\/\/.*@/, "//***:***@")})`);

  try {
    await mongoose.connect(mongoUri);
    console.log("Connected successfully.\n");

    const email = options.email.toLowerCase();
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      console.log(`[INFO] Existing user found for '${email}':`);
      console.log(`  Current Name:    ${existingUser.name}`);
      console.log(`  Current Role:    ${existingUser.role} (isAdmin: ${Boolean(existingUser.isAdmin)})`);
      console.log(`  Current Status:  ${existingUser.isBlocked ? "BLOCKED" : "ACTIVE"}`);

      console.log("\nProposed Action: PROMOTE EXISTING USER TO ADMIN");
      console.log(`  New Role:     admin`);
      console.log(`  New isAdmin:  true`);
      console.log(`  Trust Tier:   TRUSTED`);
      if (options.password) {
        if (options.password.length < 8) {
          console.error("ERROR: Password must be at least 8 characters long.");
          await mongoose.disconnect();
          process.exit(1);
        }
        console.log(`  Password:     [Will be updated to new hashed password]`);
      }
      if (options.name) {
        console.log(`  Name:         ${existingUser.name} -> ${options.name}`);
      }

      if (!options.execute) {
        console.log("\n[DRY RUN COMPLETE] No modifications were written to the database.");
        console.log("To apply this promotion, rerun with '--execute':");
        console.log(`  node scripts/bootstrapAdmin.js --email=${options.email}${options.password ? ` --password=${options.password}` : ""}${options.name ? ` --name="${options.name}"` : ""} --execute${isProduction ? " --confirm-production" : ""}`);
        await mongoose.disconnect();
        process.exit(0);
      }

      existingUser.role = "admin";
      existingUser.isAdmin = true;
      existingUser.trustTier = "TRUSTED";
      existingUser.isBlocked = false;
      if (options.name) existingUser.name = options.name;
      if (options.password) {
        existingUser.password = await bcrypt.hash(options.password, 10);
      }
      await existingUser.save();

      console.log("\n[SUCCESS] Existing user successfully promoted to Administrator!");
      console.log(`  User Email: ${existingUser.email}`);
      console.log(`  Role:       ${existingUser.role}`);
      console.log(`  isAdmin:    ${existingUser.isAdmin}`);
      console.log("\nYou can now log in at:");
      console.log("  http://localhost:5173/admin/login  or  http://localhost:5173/login");
    } else {
      console.log(`[INFO] No existing user found for '${email}'.`);
      console.log("\nProposed Action: CREATE BRAND NEW ADMINISTRATOR ACCOUNT");

      if (!options.password || options.password.length < 8) {
        console.error("ERROR: Creating a new user requires '--password' (minimum 8 characters).");
        console.error("Example: --password=YourSecurePassword123!");
        await mongoose.disconnect();
        process.exit(1);
      }

      const adminName = options.name || "Platform Administrator";
      console.log(`  Name:       ${adminName}`);
      console.log(`  Email:      ${email}`);
      console.log(`  Role:       admin`);
      console.log(`  isAdmin:    true`);
      console.log(`  Trust Tier: TRUSTED`);

      if (!options.execute) {
        console.log("\n[DRY RUN COMPLETE] No modifications were written to the database.");
        console.log("To create this admin account, rerun with '--execute':");
        console.log(`  node scripts/bootstrapAdmin.js --email=${options.email} --password="${options.password}" --name="${adminName}" --execute${isProduction ? " --confirm-production" : ""}`);
        await mongoose.disconnect();
        process.exit(0);
      }

      const hashedPassword = await bcrypt.hash(options.password, 10);
      const newAdmin = new User({
        name: adminName,
        email,
        password: hashedPassword,
        role: "admin",
        isAdmin: true,
        trustTier: "TRUSTED",
        isBlocked: false
      });
      await newAdmin.save();

      console.log("\n[SUCCESS] Administrator account created successfully!");
      console.log(`  Name:     ${newAdmin.name}`);
      console.log(`  Email:    ${newAdmin.email}`);
      console.log(`  Role:     ${newAdmin.role}`);
      console.log(`  isAdmin:  ${newAdmin.isAdmin}`);
      console.log("\nYou can now log in at:");
      console.log("  http://localhost:5173/admin/login  or  http://localhost:5173/login");
    }

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("FATAL ERROR:", err.message);
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
