"""Which run of the code the Vision tests test: the commit, its tag, the branch and the base branch.

The SDK guesses none of them. In GitHub Actions and GitLab CI they are read in the CI's variables; on a
workstation, in git: the commit checked out, its tag, the current branch, and no base branch.
"""
import os
import subprocess


def _variable(name):
    value = os.environ.get(name, "").strip()
    return value or None


def _git(*args):
    try:
        out = subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None
    return out or None


def _required(name):
    value = _variable(name)
    if value is None:
        raise RuntimeError(f"{name} is not set: the CI gives it to every job.")
    return value


def read_run():
    """The keyword arguments `commit`, `tag`, `branch` and `base_branch` of VisionSettings."""
    if _variable("GITHUB_ACTIONS"):
        ref_type, ref_name = _variable("GITHUB_REF_TYPE"), _variable("GITHUB_REF_NAME")
        return {
            "commit": _required("GITHUB_SHA"),
            "tag": ref_name if ref_type == "tag" else None,
            "branch": _variable("GITHUB_HEAD_REF") or (ref_name if ref_type == "branch" else None),
            "base_branch": _variable("GITHUB_BASE_REF"),
        }
    if _variable("GITLAB_CI"):
        return {
            "commit": _required("CI_COMMIT_SHA"),
            "tag": _variable("CI_COMMIT_TAG"),
            "branch": _variable("CI_MERGE_REQUEST_SOURCE_BRANCH_NAME") or _variable("CI_COMMIT_BRANCH"),
            "base_branch": _variable("CI_MERGE_REQUEST_TARGET_BRANCH_NAME"),
        }
    commit = _git("rev-parse", "HEAD")
    if commit is None:
        raise RuntimeError("No commit: run the Vision tests inside a git repository, or in GitHub Actions or GitLab CI.")
    tags = _git("tag", "--points-at", commit)
    return {
        "commit": commit,
        "tag": tags.splitlines()[0] if tags else None,
        "branch": _git("branch", "--show-current"),
        "base_branch": None,
    }
