using System.ComponentModel;
using System.Diagnostics;
using DeltaQa.Vision;

namespace GoodDeal;

/// <summary>
/// The settings of a Vision test of this project: the commit, the tag and the branches of the run,
/// read in the variables of GitHub Actions or GitLab CI, else in git on a workstation.
/// </summary>
public static class VisionRun
{
    /// <summary>Why the Vision tests are skipped without a key.</summary>
    public const string Skipped = "Vision tests skipped: set DELTAQA_API_KEY to an API key of your Delta-QA workspace to run them";

    /// <summary>Whether the Vision tests can run: they need a Delta-QA API key.</summary>
    public static bool Enabled => Env("DELTAQA_API_KEY") != "";

    /// <summary>Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test.</summary>
    private const string Demo = "dotnet-playwright";

    public static VisionSettings Settings(string id, string name) => new($"{Demo}/{id}", $"{name} ({Demo})", Commit(), Branch())
    {
        App = "GoodDeal playground",
        Tag = Tag(),
        BaseBranch = BaseBranch(),
        // Each page is taken twice: on a laptop screen and on a phone.
        Sizes = [new Size(1280, 800), new Size(390, 844)],
    };

    private static bool IsGitHub => Env("GITHUB_ACTIONS") == "true";

    private static bool IsGitLab => Env("GITLAB_CI") == "true";

    private static string Commit() =>
        IsGitHub ? Env("GITHUB_SHA") : IsGitLab ? Env("CI_COMMIT_SHA") : Git("rev-parse", "HEAD");

    private static string? Tag()
    {
        if (IsGitHub)
        {
            return Env("GITHUB_REF_TYPE") == "tag" ? Env("GITHUB_REF_NAME") : null;
        }
        if (IsGitLab)
        {
            return OrNull(Env("CI_COMMIT_TAG"));
        }
        // No tag on the commit: git says so with an error, and the run has no tag.
        return GitOrNull("describe", "--tags", "--exact-match", "HEAD");
    }

    /// <summary>
    /// The branch tested. Delta-QA files every Vision test under a branch: a detached commit or the build of a tag has
    /// none of its own, so DELTAQA_BRANCH gives the branch it is built for.
    /// </summary>
    private static string Branch() =>
        RunBranch() ?? OrNull(Env("DELTAQA_BRANCH")) ?? throw new InvalidOperationException(
            "No branch: Delta-QA files every Vision test under a branch. On a detached commit or the build of a tag, "
            + "set DELTAQA_BRANCH to the branch it is built for.");

    /// <summary>The branch of the run as the CI or git gives it; null when there is none.</summary>
    private static string? RunBranch()
    {
        if (IsGitHub)
        {
            return OrNull(Env("GITHUB_HEAD_REF")) ?? (Env("GITHUB_REF_TYPE") == "branch" ? Env("GITHUB_REF_NAME") : null);
        }
        if (IsGitLab)
        {
            return OrNull(Env("CI_MERGE_REQUEST_SOURCE_BRANCH_NAME")) ?? OrNull(Env("CI_COMMIT_BRANCH"));
        }
        string branch = Git("rev-parse", "--abbrev-ref", "HEAD");
        return branch == "HEAD" ? null : branch; // a detached commit is on no branch
    }

    /// <summary>The target of the pull or merge request; on a workstation, none.</summary>
    private static string? BaseBranch() =>
        IsGitHub ? OrNull(Env("GITHUB_BASE_REF")) : IsGitLab ? OrNull(Env("CI_MERGE_REQUEST_TARGET_BRANCH_NAME")) : null;

    private static string Env(string name) => Environment.GetEnvironmentVariable(name) ?? "";

    private static string? OrNull(string value) => value == "" ? null : value;

    private static string Git(params string[] args) =>
        GitOrNull(args) ?? throw new InvalidOperationException(
            $"git {string.Join(' ', args)} failed: run the tests from a git clone, or in GitHub Actions or GitLab CI");

    private static string? GitOrNull(params string[] args)
    {
        var start = new ProcessStartInfo("git") { RedirectStandardOutput = true, RedirectStandardError = true };
        foreach (string arg in args)
        {
            start.ArgumentList.Add(arg);
        }
        try
        {
            using Process git = Process.Start(start)!;
            string output = git.StandardOutput.ReadToEnd().Trim();
            git.WaitForExit();
            return git.ExitCode == 0 && output != "" ? output : null;
        }
        catch (Win32Exception e)
        {
            throw new InvalidOperationException("git could not be started: install git, or run in GitHub Actions or GitLab CI", e);
        }
    }
}
