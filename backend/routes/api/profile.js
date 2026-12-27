import express from "express";
import auth from "../../middleware/auth.js";
import { check, validationResult } from "express-validator";
import normalize from "normalize-url";
import axios from "axios";
import Profile from "../../models/Profile.js";
import User from "../../models/User.js";
import Post from "../../models/Post.js";

const router = express.Router();

// @route GET api/profile/me
// @description get current users profile
// @access Private
router.get("/me", auth, async (req, res) => {
    try {
        const profile = await Profile.findOne({
            user: req.user.id,
        }).populate("user", ["name", "avatar"]);

        if (!profile) {
            return res
                .status(404)
                .json({ msg: "There is no profile for this user" });
        }

        res.json(profile);
    } catch (error) {
        console.error(error.message);
        res.status(500).send("Server error profile");
    }
});

// @route POST api/profile/
// @description Create or update user profile
// @access Private
router.post(
    "/",
    [
        auth,
        [
            check("status", "Status is required").not().isEmpty(),
            check("skills", "Skills is required").not().isEmpty(),
        ],
    ],
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const {
            company,
            website,
            location,
            bio,
            status,
            githubusername,
            skills,
            youtube,
            twitter,
            facebook,
            instagram,
            linkedin,
        } = req.body;

        // Links are shown as anchors, so only accept real web addresses.
        const links = {};
        for (const [field, value] of Object.entries({
            website,
            youtube,
            twitter,
            facebook,
            instagram,
            linkedin,
        })) {
            links[field] = "";
            if (!value) continue;
            try {
                links[field] = normalize(value, { forceHttps: true });
                if (!links[field].startsWith("https://")) throw new Error();
            } catch {
                return res.status(400).json({
                    errors: [{ msg: `Please enter a valid ${field} link` }],
                });
            }
        }

        //build profile object
        const profileFields = {
            user: req.user.id,
            company,
            location,
            website: links.website,
            bio,
            skills: Array.isArray(skills)
                ? skills
                : skills.split(",").map((skill) => " " + skill.trim()),
            status,
            githubusername,
        };
        //build social array
        profileFields.social = {};
        if (links.youtube) profileFields.social.youtube = links.youtube;
        if (links.twitter) profileFields.social.twitter = links.twitter;
        if (links.facebook) profileFields.social.facebook = links.facebook;
        if (links.linkedin) profileFields.social.linkedin = links.linkedin;
        if (links.instagram) profileFields.social.instagram = links.instagram;

        try {
            let profile = await Profile.findOne({ user: req.user.id });

            if (profile) {
                //update
                profile = await Profile.findOneAndUpdate(
                    { user: req.user.id },
                    { $set: profileFields },
                    { new: true }
                );

                return res.json(profile);
            }
            //create
            profile = new Profile(profileFields);
            await profile.save();
            res.json(profile);
        } catch (err) {
            console.error(err.message);
            res.status(500).send("Server error profile");
        }
    }
);

// @route GET api/profile/
// @description Get all profiles
// @access Public
router.get("/", async (req, res) => {
    try {
        const profiles = await Profile.find()
            .sort({ date: 1 })
            .populate("user", ["name", "avatar"]);
        // Skip profiles whose account no longer exists.
        res.json(profiles.filter((profile) => profile.user));
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error Profile");
    }
});

// @route GET api/profile/user/:user_id
// @description Get profile by user id
// @access Public
router.get("/user/:user_id", async (req, res) => {
    try {
        const profile = await Profile.findOne({
            user: req.params.user_id,
        }).populate("user", ["name", "avatar"]);

        if (!profile?.user) {
            return res.status(404).json({ msg: "Profile Not Found" });
        }
        res.json(profile);
    } catch (err) {
        console.error(err.message);
        if (err.kind == "ObjectId") {
            return res.status(404).json({ msg: "Profile Not Found" });
        }
        res.status(500).send("Server Error Profile");
    }
});

// @route DELETE api/profile/
// @description DELETE profile by user id
// @access Public
router.delete("/", auth, async (req, res) => {
    try {
        //Remove user post
        await Post.deleteMany({ user: req.user.id });
        //remove profile
        await Profile.findOneAndDelete({ user: req.user.id });
        //remove user
        await User.findOneAndDelete({ _id: req.user.id });

        res.json({ msg: "User Deleted Successfully" });
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error Profile");
    }
});

// @route PUT api/profile/experience
// @description Add profile experience
// @access Private
router.put(
    "/experience",
    [
        auth,
        [
            check("title", "Title is required").not().isEmpty(),
            check("company", "Company is required").not().isEmpty(),
            check("from", "From date is required").not().isEmpty(),
        ],
    ],
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { title, company, location, from, to, current, description } =
            req.body;

        const newExp = {
            title,
            company,
            location,
            from,
            to,
            current,
            description,
        };

        try {
            const profile = await Profile.findOne({ user: req.user.id });
            profile.experience.unshift(newExp);
            await profile.save();

            res.json(profile);
        } catch (err) {
            console.error(err.message);
            res.status(500).send("Server Error");
        }
    }
);

// @route DELETE api/profile/experience/:exp_id
// @description DELETE experience from profile
// @access Private
router.delete("/experience/:exp_id", auth, async (req, res) => {
    try {
        const profile = await Profile.findOne({ user: req.user.id });

        //get remvove index
        const removeIndex = profile.experience
            .map((item) => item.id)
            .indexOf(req.params.exp_id);

        if (removeIndex < 0) {
            return res.status(404).json({ msg: "No such exprience found" });
        } else {
            profile.experience.splice(removeIndex, 1);
            await profile.save();
            return res.json(profile);
        }
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
});

// @route PUT api/profile/education
// @description Add profile education
// @access Private
router.put(
    "/education",
    [
        auth,
        [
            check("school", "school is required").not().isEmpty(),
            check("degree", "Degree is required").not().isEmpty(),
            check("fieldofstudy", "Field of study is required").not().isEmpty(),
            check("from", "From date is required").not().isEmpty(),
        ],
    ],
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { school, degree, fieldofstudy, from, to, current, description } =
            req.body;

        const newEdu = {
            school,
            degree,
            fieldofstudy,
            from,
            to,
            current,
            description,
        };

        try {
            const profile = await Profile.findOne({ user: req.user.id });
            profile.education.unshift(newEdu);
            await profile.save();

            return res.json(profile);
        } catch (err) {
            console.error(err.message);
            return res.status(500).send("Server Error");
        }
    }
);

// @route DELETE api/profile/education/:edu_id
// @description DELETE education from profile
// @access Private
router.delete("/education/:edu_id", auth, async (req, res) => {
    try {
        const profile = await Profile.findOne({ user: req.user.id });

        //get remvove index
        const removeIndex = profile.education
            .map((item) => item.id)
            .indexOf(req.params.edu_id);
        if (removeIndex < 0) {
            return res.status(404).json({ msg: "No such education found" });
        } else {
            profile.education.splice(removeIndex, 1);
            await profile.save();

            return res.json(profile);
        }
    } catch (err) {
        console.error(err.message);
        return res.status(500).send("Server Error");
    }
});

// @route    GET api/profile/github/:username
// @desc     Get user repos from Github
// @access   Public
router.get("/github/:username", async (req, res) => {
    try {
        const username = encodeURIComponent(req.params.username);
        const uri = `https://api.github.com/users/${username}/repos?per_page=5&sort=created&direction=desc`;

        const headers = { "user-agent": "codebridge" };
        const token = process.env.githubToken;

        let githubResponse;
        try {
            githubResponse = await axios.get(uri, {
                headers: token
                    ? { ...headers, Authorization: `Bearer ${token}` }
                    : headers,
            });
        } catch (err) {
            // An expired token should not hide public repos.
            if (!token || err.response?.status !== 401) throw err;
            githubResponse = await axios.get(uri, { headers });
        }
        return res.json(githubResponse.data);
    } catch (err) {
        console.error(err.message);
        return res.status(404).send("No github profile found");
    }
});

export default router;