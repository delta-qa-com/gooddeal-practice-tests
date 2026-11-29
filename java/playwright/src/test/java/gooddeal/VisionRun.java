package gooddeal;

import com.deltaqa.vision.sdk.VisionSettings;
import com.deltaqa.vision.sdk.core.PageDriver.Size;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * The settings of a Vision test of this project: the commit, the tag and the branches of the run,
 * read in the variables of GitHub Actions or GitLab CI, else in git on a workstation.
 */
final class VisionRun {

    /** Each page is taken twice: on a laptop screen and on a phone. */
    private static final List<Size> SIZES = List.of(new Size(1280, 800), new Size(390, 844));

    private static final Map<String, String> ENV = System.getenv();

    private VisionRun() {
    }

    /** Whether the Vision tests can run: they need a Delta-QA API key. */
    static boolean enabled() {
        return !env("DELTAQA_API_KEY").isEmpty();
    }

    /** Why the Vision tests are skipped without a key. */
    static final String SKIPPED = "Vision tests skipped: set DELTAQA_API_KEY to an API key of your Delta-QA workspace to run them";

    /** Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test. */
    private static final String DEMO = "java-playwright";

    static VisionSettings settings(String id, String name) {
        return new VisionSettings(DEMO + "/" + id, name + " (" + DEMO + ")", "GoodDeal playground", commit(), tag(), branch(), baseBranch(), SIZES, true);
    }

    private static String commit() {
        if (isGitHub()) {
            return env("GITHUB_SHA");
        }
        if (isGitLab()) {
            return env("CI_COMMIT_SHA");
        }
        return git("rev-parse", "HEAD");
    }

    private static String tag() {
        if (isGitHub()) {
            return env("GITHUB_REF_TYPE").equals("tag") ? env("GITHUB_REF_NAME") : null;
        }
        if (isGitLab()) {
            return orNull(env("CI_COMMIT_TAG"));
        }
        // No tag on the commit: git says so with an error, and the run has no tag.
        return gitOrNull("describe", "--tags", "--exact-match", "HEAD");
    }

    private static String branch() {
        if (isGitHub()) {
            if (!env("GITHUB_HEAD_REF").isEmpty()) {
                return env("GITHUB_HEAD_REF");
            }
            return env("GITHUB_REF_TYPE").equals("branch") ? env("GITHUB_REF_NAME") : null;
        }
        if (isGitLab()) {
            String mergeRequestSource = env("CI_MERGE_REQUEST_SOURCE_BRANCH_NAME");
            return mergeRequestSource.isEmpty() ? orNull(env("CI_COMMIT_BRANCH")) : mergeRequestSource;
        }
        String branch = git("rev-parse", "--abbrev-ref", "HEAD");
        return branch.equals("HEAD") ? null : branch; // a detached commit is on no branch
    }

    /** The target of the pull or merge request; on a workstation, none. */
    private static String baseBranch() {
        if (isGitHub()) {
            return orNull(env("GITHUB_BASE_REF"));
        }
        if (isGitLab()) {
            return orNull(env("CI_MERGE_REQUEST_TARGET_BRANCH_NAME"));
        }
        return null;
    }

    private static boolean isGitHub() {
        return env("GITHUB_ACTIONS").equals("true");
    }

    private static boolean isGitLab() {
        return env("GITLAB_CI").equals("true");
    }

    private static String env(String name) {
        return ENV.getOrDefault(name, "");
    }

    private static String orNull(String value) {
        return value.isEmpty() ? null : value;
    }

    private static String git(String... args) {
        String out = gitOrNull(args);
        if (out == null) {
            throw new IllegalStateException("git " + String.join(" ", args) + " failed: run the tests from a git clone, or in GitHub Actions or GitLab CI");
        }
        return out;
    }

    private static String gitOrNull(String... args) {
        String[] command = new String[args.length + 1];
        command[0] = "git";
        System.arraycopy(args, 0, command, 1, args.length);
        try {
            Process process = new ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.DISCARD).start();
            String out = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            return process.waitFor() == 0 && !out.isEmpty() ? out : null;
        } catch (IOException e) {
            throw new IllegalStateException("git could not be started: install git, or run in GitHub Actions or GitLab CI", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while reading git", e);
        }
    }
}
