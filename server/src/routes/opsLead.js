const express = require("express");
const auth = require("../middleware/auth");
const requirePermission = require("../middleware/requirePermission");
const { buildPrejobHtml, prejobTitle } = require("../services/prejobDocument");
const { createGoogleDoc } = require("../services/googleDoc");

const router = express.Router();

router.post("/prejob-document", auth, requirePermission("ops-lead-job:view"), async (req, res, next) => {
  try {
    const form = req.body && typeof req.body === "object" ? req.body : {};
    const title = prejobTitle(form);
    const html = buildPrejobHtml(form);
    const doc = await createGoogleDoc({ title, html, shareWith: req.user.email });
    res.status(201).json({ id: doc.id, url: doc.url, title: doc.name });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
