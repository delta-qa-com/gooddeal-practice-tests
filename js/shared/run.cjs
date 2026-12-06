/**
 * Where the store is, when the Vision tests run, and which run of the code they test — shared by every
 * tool folder of js/.
 *
 * Delta-QA files every Vision test under a commit, with its tag and its branches. The SDK guesses none
 * of them: this file reads them, in GitHub Actions or GitLab CI from their variables, elsewhere from git.
 */
"use strict";

const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { journeys, sizes } = require("./data.cjs");

/** A variable of the environment, `null` when it is not set or empty. */
function variable(name) {
  const value = process.env[name];
  return value === undefined || value.trim() === "" ? null : value.trim();
}

/** The answer of a git command, `null` when git gives nothing or fails (no git, no repository). */
function git(...args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

/** The root of the store under test, always ending with a slash: `PLAYGROUND_URL`, or the online store. */
const baseUrl = (variable("PLAYGROUND_URL") ?? "https://delta-qa.com/playground/").replace(/\/?$/, "/");

/** The Vision tests run only with an API key: without it they are skipped. */
const visionEnabled = variable("DELTAQA_API_KEY") !== null;

const skipReason =
  "Vision tests skipped: set DELTAQA_API_KEY to an API key of your Delta-QA workspace to run them " +
  "(and DELTAQA_SERVER_URL for a server other than https://api.delta-qa.com).";

/**
 * The run tested: `{ commit, tag, branch, baseBranch }`, as the Vision API asks for them.
 * In GitHub Actions and GitLab CI, their variables. Elsewhere, git: the commit checked out, its tag,
 * the current branch (none when the commit is detached), and no base branch.
 */
function readRun() {
  const run = readCiRun();
  // The SDK files every Vision test under a branch: a detached commit or the build of a tag has none of
  // its own, so DELTAQA_BRANCH gives the branch it is built for.
  const branch = run.branch ?? variable("DELTAQA_BRANCH");
  if (!branch) {
    throw new Error(
      "No branch: Delta-QA files every Vision test under a branch. On a detached commit or the build of a tag, " +
        "set DELTAQA_BRANCH to the branch it is built for.",
    );
  }
  return { ...run, branch };
}

/** The run as the CI or git gives it, `branch` included even when there is none (`null`). */
function readCiRun() {
  if (variable("GITHUB_ACTIONS")) {
    const commit = variable("GITHUB_SHA");
    if (!commit) throw new Error("GITHUB_SHA is not set: GitHub Actions gives it to every job.");
    const refType = variable("GITHUB_REF_TYPE");
    return {
      commit,
      tag: refType === "tag" ? variable("GITHUB_REF_NAME") : null,
      branch: variable("GITHUB_HEAD_REF") ?? (refType === "branch" ? variable("GITHUB_REF_NAME") : null),
      baseBranch: variable("GITHUB_BASE_REF"),
    };
  }
  if (variable("GITLAB_CI")) {
    const commit = variable("CI_COMMIT_SHA");
    if (!commit) throw new Error("CI_COMMIT_SHA is not set: GitLab CI gives it to every job.");
    return {
      commit,
      tag: variable("CI_COMMIT_TAG"),
      branch: variable("CI_MERGE_REQUEST_SOURCE_BRANCH_NAME") ?? variable("CI_COMMIT_BRANCH"),
      baseBranch: variable("CI_MERGE_REQUEST_TARGET_BRANCH_NAME"),
    };
  }
  const commit = git("rev-parse", "HEAD");
  if (!commit) throw new Error("No commit: run the Vision tests inside a git repository that has at least one commit.");
  return {
    commit,
    tag: git("tag", "--points-at", commit)?.split("\n")[0] ?? null,
    branch: git("branch", "--show-current"),
    baseBranch: null,
  };
}

/**
 * The settings of the Vision test of a journey: its id and name, the store as its application, the run,
 * and the two sizes each page is taken at (a laptop screen and a phone).
 *
 * @param {keyof typeof journeys} journey
 */
function visionSettings(journey) {
  // Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test. The demo is the folder its runner starts in (js/playwright, js/cypress…).
  const demo = `js-${path.basename(process.cwd())}`;
  const { id, name } = journeys[journey];
  return { id: `${demo}/${id}`, name: `${name} (${demo})`, app: "GoodDeal playground", ...readRun(), sizes };
}

module.exports = { baseUrl, visionEnabled, skipReason, readRun, visionSettings };
