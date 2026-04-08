// Load environment variables from the .env file (keeps sensitive data like DB URI private)
require("dotenv").config();

const mongoose = require("mongoose");

// Suppress the Mongoose 6 → 7 strictQuery deprecation warning
mongoose.set("strictQuery", true);

// ─── 1. Connect to MongoDB Atlas ───────────────────────────────────────────────
// We read the URI from the .env file so credentials are never hard-coded
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// ─── 2. Define the Person Schema ──────────────────────────────────────────────
// Describes the shape and types of a "Person" document in MongoDB
const personSchema = new mongoose.Schema({
  name: { type: String, required: true }, // name is mandatory
  age: { type: Number },                  // age is optional
  favoriteFoods: [String],                // array of strings (defaults to [])
});

// Compile the schema into a Model — the Model is used for all DB interactions
const Person = mongoose.model("Person", personSchema);

// ─── 3. Create and Save a Single Record ───────────────────────────────────────
// Instantiate a new Person document and persist it with document.save()
const createAndSavePerson = (done) => {
  // Build a new Person instance with the required fields
  const newPerson = new Person({
    name: "Alice",
    age: 28,
    favoriteFoods: ["pizza", "sushi"],
  });

  // Save the document; the callback follows the Node convention (err, data)
  newPerson.save(function (err, data) {
    if (err) return done(err); // forward any error to done()
    done(null, data);          // pass the saved document on success
  });
};

// ─── 4. Create Many Records with Model.create() ───────────────────────────────
// Useful for seeding the database with multiple documents at once
const createManyPeople = (arrayOfPeople, done) => {
  // Model.create() accepts an array of objects and inserts them all in one call
  Person.create(arrayOfPeople, function (err, data) {
    if (err) return done(err);
    done(null, data); // data = array of created documents
  });
};

// ─── 5. Find All People by Name — Model.find() ────────────────────────────────
// Returns an array of all documents whose name matches the argument
const findPeopleByName = (personName, done) => {
  // Model.find() with a query object; returns an array (possibly empty)
  Person.find({ name: personName }, function (err, data) {
    if (err) return done(err);
    done(null, data);
  });
};

// ─── 6. Find One Person by Favourite Food — Model.findOne() ───────────────────
// Returns the FIRST document that contains the given food in favoriteFoods
const findOneByFood = (food, done) => {
  // Model.findOne() returns a single document (or null if not found)
  Person.findOne({ favoriteFoods: food }, function (err, data) {
    if (err) return done(err);
    done(null, data);
  });
};

// ─── 7. Find a Person by _id — Model.findById() ───────────────────────────────
// MongoDB generates a unique _id for every document; we can query by it directly
const findPersonById = (personId, done) => {
  // Model.findById() is a shortcut for Model.findOne({ _id: personId })
  Person.findById(personId, function (err, data) {
    if (err) return done(err);
    done(null, data);
  });
};

// ─── 8. Classic Update: Find → Edit → Save ────────────────────────────────────
// Fetches a person by _id, modifies the document in memory, then saves it back
const findEditThenSave = (personId, done) => {
  const foodToAdd = "hamburger";

  // Step 1 — retrieve the document from the database
  Person.findById(personId, function (err, person) {
    if (err) return done(err);

    // Step 2 — mutate the in-memory document
    person.favoriteFoods.push(foodToAdd); // add "hamburger" to the array

    // Step 3 — persist the change back to MongoDB
    person.save(function (err, updatedPerson) {
      if (err) return done(err);
      done(null, updatedPerson);
    });
  });
};

// ─── 9. New Update: Model.findOneAndUpdate() ──────────────────────────────────
// Finds a document by name and atomically updates one of its fields
const findAndUpdate = (personName, done) => {
  const ageToSet = 20;

  // { new: true } tells Mongoose to return the document AFTER the update
  // Without it, the old (pre-update) document would be returned
  Person.findOneAndUpdate(
    { name: personName },          // query: match by name
    { age: ageToSet },             // update: set age to 20
    { new: true },                 // option: return the updated document
    function (err, updatedPerson) {
      if (err) return done(err);
      done(null, updatedPerson);
    }
  );
};

// ─── 10. Delete One Document — Model.findByIdAndRemove() ──────────────────────
// Removes the document with the given _id and returns the removed document
const removeById = (personId, done) => {
  // findByIdAndRemove() is a convenient shortcut for findOneAndRemove by _id
  Person.findByIdAndRemove(personId, function (err, removedPerson) {
    if (err) return done(err);
    done(null, removedPerson); // returns the document that was just deleted
  });
};

// ─── 11. Delete Many Documents — Model.remove() ───────────────────────────────
// Removes every document whose name equals "Mary"
// Note: Model.remove() returns an outcome object, NOT the deleted documents
const removeManyPeople = (done) => {
  const nameToRemove = "Mary";

  // Pass a query object specifying which documents to delete
  Person.remove({ name: nameToRemove }, function (err, outcome) {
    if (err) return done(err);
    done(null, outcome); // outcome = { ok: 1, n: <count> }
  });
};

// ─── 12. Chain Query Helpers ──────────────────────────────────────────────────
// Find people who like burritos; sort by name; limit to 2 results; hide age
const queryChain = (done) => {
  const foodToSearch = "burritos";

  Person.find({ favoriteFoods: foodToSearch }) // filter: likes burritos
    .sort({ name: 1 })                         // sort: ascending alphabetical by name
    .limit(2)                                  // limit: at most 2 documents
    .select({ age: 0 })                        // projection: exclude the age field
    .exec(function (err, data) {               // execute the query
      if (err) return done(err);
      done(null, data);
    });
};

// ─── Exports ──────────────────────────────────────────────────────────────────
// Export every function so they can be tested or used from another module
module.exports = {
  PersonModel: Person,
  createAndSavePerson,
  createManyPeople,
  findPeopleByName,
  findOneByFood,
  findPersonById,
  findEditThenSave,
  findAndUpdate,
  removeById,
  removeManyPeople,
  queryChain,
};

// ─── Express Web Server ───────────────────────────────────────────────────────
// Exposes every Mongoose operation as an HTTP endpoint so results can be
// viewed in a browser. Only starts when the file is run directly.
if (require.main === module) {
  const express = require("express");
  const app = express();
  const PORT = 3000;

  // Helper: wraps the callback-based functions in a Promise
  const run = (fn, ...args) =>
    new Promise((resolve, reject) =>
      fn(...args, (err, data) => (err ? reject(err) : resolve(data)))
    );

  // ── GET / — Home page with links to every operation ─────────────────────
  app.get("/", (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>Mongoose Checkpoint</title>
        <style>
          body { font-family: sans-serif; max-width: 600px; margin: 40px auto; }
          h1   { color: #333; }
          ul   { line-height: 2; }
          a    { color: #0070f3; text-decoration: none; }
          a:hover { text-decoration: underline; }
          .warn { color: #888; font-size: 0.85em; }
        </style>
      </head>
      <body>
        <h1>Mongoose &amp; Node.js Checkpoint</h1>
        <p>Click an endpoint to run the corresponding CRUD operation:</p>
        <ul>
          <li><a href="/run-all">/run-all</a> — Run all 10 operations in sequence</li>
          <li><a href="/create">/create</a> — Create &amp; save one person</li>
          <li><a href="/create-many">/create-many</a> — Create many people</li>
          <li><a href="/find/Mary">/find/:name</a> — Find people by name</li>
          <li><a href="/find-food/burritos">/find-food/:food</a> — Find one person by favourite food</li>
          <li><a href="/people">/people</a> — List everyone in the DB</li>
        </ul>
        <p class="warn">All responses are JSON.</p>
      </body>
      </html>
    `);
  });

  // ── GET /run-all — Execute all 10 CRUD operations and return a summary ───
  app.get("/run-all", async (req, res) => {
    try {
      const results = {};

      // Wipe the collection first so every run starts from a clean state
      await Person.deleteMany({});

      // 1 — createAndSavePerson
      const saved = await run(createAndSavePerson);
      results["1_createAndSavePerson"] = saved;

      // 2 — createManyPeople
      const seedData = [
        { name: "Bob",   age: 30, favoriteFoods: ["burritos", "tacos"] },
        { name: "Mary",  age: 25, favoriteFoods: ["burritos"] },
        { name: "Mary",  age: 22, favoriteFoods: ["pizza"] },
        { name: "Carol", age: 35, favoriteFoods: ["burritos", "sushi"] },
      ];
      results["2_createManyPeople"] = await run(createManyPeople, seedData);

      // 3 — findPeopleByName
      results["3_findPeopleByName"] = await run(findPeopleByName, "Mary");

      // 4 — findOneByFood
      results["4_findOneByFood"] = await run(findOneByFood, "burritos");

      // 5 — findPersonById
      results["5_findPersonById"] = await run(findPersonById, saved._id);

      // 6 — findEditThenSave (add hamburger)
      results["6_findEditThenSave"] = await run(findEditThenSave, saved._id);

      // 7 — findAndUpdate (set Bob's age to 20)
      results["7_findAndUpdate"] = await run(findAndUpdate, "Bob");

      // 8 — removeById
      results["8_removeById"] = await run(removeById, saved._id);

      // 9 — removeManyPeople (deletes all Marys)
      results["9_removeManyPeople"] = await run(removeManyPeople);

      // 10 — queryChain (burrito fans, sorted, limited, no age)
      results["10_queryChain"] = await run(queryChain);

      res.json({ success: true, results });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── GET /create — Create and save a single person ───────────────────────
  app.get("/create", async (req, res) => {
    try {
      const person = await run(createAndSavePerson);
      res.json({ success: true, person });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── GET /create-many — Seed several people ──────────────────────────────
  app.get("/create-many", async (req, res) => {
    try {
      const seedData = [
        { name: "Bob",   age: 30, favoriteFoods: ["burritos", "tacos"] },
        { name: "Mary",  age: 25, favoriteFoods: ["burritos"] },
        { name: "Carol", age: 35, favoriteFoods: ["burritos", "sushi"] },
      ];
      const people = await run(createManyPeople, seedData);
      res.json({ success: true, inserted: people.length, people });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── GET /find/:name — Find all people with the given name ───────────────
  app.get("/find/:name", async (req, res) => {
    try {
      const people = await run(findPeopleByName, req.params.name);
      res.json({ success: true, count: people.length, people });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── GET /find-food/:food — Find one person by favourite food ────────────
  app.get("/find-food/:food", async (req, res) => {
    try {
      const person = await run(findOneByFood, req.params.food);
      res.json({ success: true, person });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── GET /people — List everyone currently in the collection ────────────
  app.get("/people", async (req, res) => {
    try {
      const people = await Person.find({});
      res.json({ success: true, count: people.length, people });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Start the HTTP server once MongoDB is ready
  mongoose.connection.once("open", () => {
    app.listen(PORT, () => {
      console.log(`✔  Connected to MongoDB`);
      console.log(`✔  Server running → http://localhost:${PORT}`);
    });
  });
}
